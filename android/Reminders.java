package app.ds.personal;
import android.app.*;
import android.content.*;
import java.time.*;
import org.json.*;

// The OS schedule contains local dates, times and recurrence only.
public final class Reminders extends BroadcastReceiver {
 static final String KEY="private-reminders", FIRE="app.ds.personal.REMINDER";
 static SharedPreferences prefs(Context c){return c.getSharedPreferences(KEY,0);}
 static PendingIntent alarm(Context c){
  return PendingIntent.getBroadcast(c,940,new Intent(c,Reminders.class).setAction(FIRE),PendingIntent.FLAG_IMMUTABLE);
 }
 static void channel(Context c){
  c.getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(KEY,"DS private reminders",NotificationManager.IMPORTANCE_HIGH));
 }
 static boolean enabled(Context c){
  channel(c);
  return Meals.allowed(c)&&c.getSystemService(NotificationManager.class).getNotificationChannel(KEY).getImportance()!=NotificationManager.IMPORTANCE_NONE;
 }
 static synchronized long update(Context c,String raw){
  try {
   JSONArray input=new JSONArray(raw),safe=new JSONArray();
   for(int i=0;i<input.length();i++){
    String value=input.getString(i);
    if(!value.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}[ODWM]"))return -1;
    LocalDateTime.parse(value.substring(0,16));
    safe.put(value);
   }
   prefs(c).edit().putString("times",safe.toString()).apply();
   return schedule(c);
  }catch(Exception e){return -1;}
 }
 static long next(String value,ZonedDateTime now){
  ZonedDateTime time=LocalDateTime.parse(value.substring(0,16)).atZone(now.getZone());
  if(!time.isAfter(now)){
   char repeat=value.charAt(16);
   if(repeat=='O')return Long.MAX_VALUE;
   time=now.withHour(time.getHour()).withMinute(time.getMinute()).withSecond(0).withNano(0);
   if(repeat=='W')time=time.with(java.time.temporal.TemporalAdjusters.nextOrSame(LocalDate.parse(value.substring(0,10)).getDayOfWeek()));
   if(repeat=='M')time=time.withDayOfMonth(Integer.parseInt(value.substring(8,10)));
   if(!time.isAfter(now))time=repeat=='D'?time.plusDays(1):repeat=='W'?time.plusWeeks(1):time.plusMonths(1);
  }
  return time.toInstant().toEpochMilli();
 }
 static synchronized long schedule(Context c){
  AlarmManager manager=c.getSystemService(AlarmManager.class);
  try{
   JSONArray list=new JSONArray(prefs(c).getString("times","[]"));
   ZonedDateTime now=ZonedDateTime.now();
   long at=Long.MAX_VALUE;
   for(int i=0;i<list.length();i++)at=Math.min(at,next(list.getString(i),now));
   if(at==Long.MAX_VALUE||!enabled(c)){
    manager.cancel(alarm(c));prefs(c).edit().remove("next").apply();return 0;
   }
   manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,alarm(c));
   prefs(c).edit().putLong("next",at).apply();
   return at;
  }catch(Exception e){return -1;}
 }
 static void show(Context c){
  if(!enabled(c))return;
  PendingIntent open=PendingIntent.getActivity(c,940,new Intent(c,Main.class),PendingIntent.FLAG_IMMUTABLE);
  c.getSystemService(NotificationManager.class).notify(940,new Notification.Builder(c,KEY)
   .setSmallIcon(android.R.drawable.ic_popup_reminder).setContentTitle("DS Assistant")
   .setContentText("Reminder due. Unlock DS and open Routines for details.")
   .setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true).setContentIntent(open).build());
 }
 @Override public void onReceive(Context c,Intent intent){
  long at=prefs(c).getLong("next",0);
  if(at>0&&at<=System.currentTimeMillis()&&System.currentTimeMillis()-at<86400000L)show(c);
  schedule(c);
 }
}
