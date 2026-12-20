package app.ds.personal;
import android.app.*;
import android.content.*;
import java.util.Calendar;
import org.json.*;
public class Meals extends BroadcastReceiver {
 static String[] labels={"Breakfast","Lunch","Dinner"};
 static boolean allowed(Context c){
  return c.getSystemService(NotificationManager.class).areNotificationsEnabled();
 }
 static void show(Context c,int id,String msg){
  if(!allowed(c))return;
  NotificationManager manager=c.getSystemService(NotificationManager.class);
  manager.createNotificationChannel(new NotificationChannel("meals","DS meal reminders",NotificationManager.IMPORTANCE_HIGH));
  PendingIntent open=PendingIntent.getActivity(c,12,new Intent(c,Main.class),PendingIntent.FLAG_IMMUTABLE);
  manager.notify(id,new Notification.Builder(c,"meals").setSmallIcon(android.R.drawable.ic_popup_reminder)
    .setContentTitle("DS Assistant").setContentText(msg).setAutoCancel(true).setContentIntent(open).build());
 }
 static void update(Context c,String json){
  try{
   JSONArray arr=new JSONArray(json);
   for(int i=0;i<3;i++){
    JSONObject info=arr.optJSONObject(i);
    int minutes=info==null?-1:info.optInt("minutes",-1);
    c.getSharedPreferences("meal",0).edit().putInt("m"+i,minutes).apply();
    schedule(c,i,info!=null&&info.optBoolean("done"));
   }
  }catch(JSONException ignored){}
 }
 static void schedule(Context c,int i,boolean done){
  AlarmManager alarms=c.getSystemService(AlarmManager.class);
  PendingIntent pi=PendingIntent.getBroadcast(c,70+i,new Intent(c,Meals.class).putExtra("i",i),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  alarms.cancel(pi);
  int t=c.getSharedPreferences("meal",0).getInt("m"+i,-1);
  if(done||t<0)c.getSystemService(NotificationManager.class).cancel(70+i);
  if(!allowed(c)||t<0||t>=1440)return;
  Calendar when=Calendar.getInstance();
  when.set(Calendar.HOUR_OF_DAY,t/60);when.set(Calendar.MINUTE,t%60);when.set(Calendar.SECOND,0);
  if(done||when.getTimeInMillis()<=System.currentTimeMillis())when.add(Calendar.DATE,1);
  alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,when.getTimeInMillis(),pi);
 }
 public void onReceive(Context c,Intent intent){
  int i=intent.getIntExtra("i",-1);
  if(i<0||i>=3)return;
  schedule(c,i,true);show(c,70+i,labels[i]+" time. Have you eaten?");
 }
}
