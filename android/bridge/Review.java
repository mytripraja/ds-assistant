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
   prompt("Open DS Assistant on this phone?",new Intent(Intent.ACTION_VIEW,Uri.parse("https://assistant.deepusiva.com/#connections")));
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
 void error(String msg){Toast.makeText(this,msg,Toast.LENGTH_LONG).show();finish();}
 void prompt(String msg,Intent next){
  new AlertDialog.Builder(this).setTitle("DS Phone").setMessage(msg).setPositiveButton("Open",(d,w)->{
   if(next==null){error("Install the selected app first.");return;}
   try{startActivity(next);finish();}catch(RuntimeException e){error("Unable to open app. Check installation and permissions.");}
  }).setNegativeButton("Cancel",(d,w)->finish()).setOnCancelListener(d->finish()).show();
 }
}
