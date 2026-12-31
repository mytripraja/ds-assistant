package app.ds.handoff;
import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.Bundle;
import android.provider.AlarmClock;
import android.widget.Toast;
import java.text.SimpleDateFormat;
import java.util.*;

public class Review extends Activity {
 public void onCreate(Bundle state){
  super.onCreate(state);
  String url=getIntent().getDataString();
  String base="dsphone://review/";
  if(url==null){
   String[] choices={"Open DS Assistant","Check Mi light","View alarms","Google Home","Alexa","View timers"};
   new AlertDialog.Builder(this).setTitle("DS Phone").setItems(choices,(dialog,index)->{
    if(index==0)prompt("Open DS Assistant?",new Intent(Intent.ACTION_VIEW,Uri.parse("https://assistant.deepusiva.com/#connections")));
    else if(index==1)lamp("status");
    else if(index==2)prompt("View alarms in Clock?",new Intent(AlarmClock.ACTION_SHOW_ALARMS));
    else if(index==5)prompt("View timers in Clock?",new Intent(AlarmClock.ACTION_SHOW_TIMERS));
    else prompt("Open "+choices[index]+"?",getPackageManager().getLaunchIntentForPackage(index==3?"com.google.android.apps.chromecast.app":"com.amazon.dee.app"));
   }).setOnCancelListener(d->finish()).show();
  }else if(url.matches("dsphone://review/mi/(status|on|off|[1-9][0-9]?|100)")){
   lamp(url.substring((base+"mi/").length()));
  }else if(url.equals(base+"timers")){
   prompt("View timers in Clock?",new Intent(AlarmClock.ACTION_SHOW_TIMERS));
  }else if(url.matches("dsphone://review/timer/[1-9][0-9]{0,4}")){
   int seconds=Integer.parseInt(url.substring((base+"timer/").length()));
   if(seconds>86400){error("Maximum timer is 24 hours.");return;}
   String duration=String.format(Locale.US,"%02d:%02d:%02d",seconds/3600,seconds/60%60,seconds%60);
   prompt("Set a "+duration+" timer in Clock? Check that it starts.",new Intent(AlarmClock.ACTION_SET_TIMER).putExtra(AlarmClock.EXTRA_LENGTH,seconds).putExtra(AlarmClock.EXTRA_MESSAGE,"DS timer").putExtra(AlarmClock.EXTRA_SKIP_UI,false));
  }else if(url.equals(base+"alarms")){
   prompt("View and edit alarms in Clock?",new Intent(AlarmClock.ACTION_SHOW_ALARMS));
  }else if(url.equals(base+"google")||url.equals(base+"alexa")){
   boolean google=url.endsWith("google");
   prompt("Open "+(google?"Google Home":"Alexa")+" to choose your device?",getPackageManager().getLaunchIntentForPackage(google?"com.google.android.apps.chromecast.app":"com.amazon.dee.app"));
  }else if(url.matches("dsphone://review/alarm/[0-9]{4}-[0-9]{2}-[0-9]{2}/([01][0-9]|2[0-3])[0-5][0-9]")){
   String stamp=url.substring((base+"alarm/").length());
   int h=Integer.parseInt(stamp.substring(11,13)),m=Integer.parseInt(stamp.substring(13));
   Calendar c=Calendar.getInstance();
   c.setLenient(false);
   c.set(Calendar.HOUR_OF_DAY,h);c.set(Calendar.MINUTE,m);c.set(Calendar.SECOND,0);c.set(Calendar.MILLISECOND,0);
   try{
    if(c.getTimeInMillis()<=System.currentTimeMillis())c.add(Calendar.DATE,1);
    if(!new SimpleDateFormat("yyyy-MM-dd/HHmm",Locale.US).format(c.getTime()).equals(stamp)){error("Clock only supports the next occurrence. Check the date in DS.");return;}
   }catch(IllegalArgumentException e){error("Invalid local time");return;}
   prompt("Open Clock for "+stamp.substring(0,10)+" at "+stamp.substring(11,13)+":"+stamp.substring(13)+"? Verify the alarm in Clock.",new Intent(AlarmClock.ACTION_SET_ALARM).putExtra(AlarmClock.EXTRA_HOUR,h).putExtra(AlarmClock.EXTRA_MINUTES,m).putExtra(AlarmClock.EXTRA_MESSAGE,"DS alarm").putExtra(AlarmClock.EXTRA_SKIP_UI,false));
  }else finish();
 }
 void lamp(String action){
  String label=action.matches("[0-9]+")?action+"%":action;
  android.content.SharedPreferences prefs=getSharedPreferences("lamp",MODE_PRIVATE);
  android.widget.EditText field=new android.widget.EditText(this);
  field.setHint("Bulb IP, e.g. 192.168.1.42");
  field.setText(prefs.getString("address",""));
  AlertDialog dialog=new AlertDialog.Builder(this).setTitle("Mi light · "+label)
   .setMessage("Use a compatible Yeelight LAN bulb on trusted Wi-Fi. Enter its private IP address. Check status before changing it.")
   .setView(field).setPositiveButton("Check status",null).setNegativeButton("Cancel",(d,w)->finish())
   .setOnCancelListener(d->finish()).show();
  android.widget.Button check=dialog.getButton(AlertDialog.BUTTON_POSITIVE);
  check.setOnClickListener(v->{
   String ip=field.getText().toString().trim();
   try{MiLamp.address(ip);}catch(Exception e){field.setError("Enter a private IPv4 address");return;}
   field.setEnabled(false);check.setEnabled(false);dialog.setMessage("Reading "+ip+"…");
   new Thread(()->{
    try{
     String status=MiLamp.run(ip,"status");
     runOnUiThread(()->{
      if(isFinishing()||isDestroyed())return;
      prefs.edit().putString("address",ip).apply();
      dialog.dismiss();
      AlertDialog.Builder review=new AlertDialog.Builder(this).setTitle("Mi light · "+ip).setMessage("Current state: "+status).setNegativeButton("Close",(d,w)->finish()).setOnCancelListener(d->finish());
      if(!action.equals("status"))review.setMessage("Current state: "+status+"\nChange to "+label+"?").setPositiveButton("Confirm",(d,w)->applyLamp(ip,action));
      review.setNeutralButton("Refresh status",(d,w)->lamp("status")).show();
     });
    }catch(Exception e){runOnUiThread(()->{
     if(isFinishing()||isDestroyed())return;
     field.setEnabled(true);check.setEnabled(true);
     dialog.setMessage("No verified response. Check Wi-Fi, IP and Yeelight LAN Control. No change requested.");
    });}
   }).start();
  });
 }
 void applyLamp(String ip,String action){
  new Thread(()->{
   String result;
   try{result=MiLamp.run(ip,action);}catch(Exception e){result="Change unverified. Check the bulb before retrying.";}
   String message=result;
   runOnUiThread(()->{
    if(!isDestroyed()&&!isFinishing())new AlertDialog.Builder(this).setTitle("Mi light · "+ip).setMessage(message).setNeutralButton("Check again",(d,w)->lamp("status"))
     .setPositiveButton("Close",(d,w)->finish()).setOnCancelListener(d->finish()).show();
   });
  }).start();
 }
 void error(String msg){Toast.makeText(this,msg,Toast.LENGTH_LONG).show();finish();}
 void prompt(String msg,Intent next){
  new AlertDialog.Builder(this).setTitle("DS Phone").setMessage(msg).setPositiveButton("Open",(d,w)->{
   if(next==null){error("Install the selected app first.");return;}
   try{startActivity(next);finish();}catch(RuntimeException e){error("Unable to open app. Check installation and permissions.");}
  }).setNegativeButton("Cancel",(d,w)->finish()).setOnCancelListener(d->finish()).show();
 }
}
