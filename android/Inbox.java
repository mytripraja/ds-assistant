package app.ds.personal;
import android.app.Notification;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.os.Bundle;
import android.os.SystemClock;
import org.json.*;
import java.util.*;
import java.util.regex.*;

public class Inbox extends NotificationListenerService {
 private static final LinkedHashMap<String,JSONObject> items=new LinkedHashMap<>();
 private static final Pattern sensitive=Pattern.compile("(?i)otp|one.time|password|passcode|verification|security code|\\bpin\\b|login|sign.in|authenticat|do not share|never share|\\bcode\\b|\\b[0-9]{4,}\\b|கடவுச்சொல்");
 private static final Pattern money=Pattern.compile("(?i)(?:₹|rs\\.?|inr)\\s*([0-9,]+(?:\\.\\d{1,2})?)");
 private static final Pattern bank=Pattern.compile("(?i)\\b(debited|credited|withdrawn|spent)\\b");
 private static final Pattern solar=Pattern.compile("(?i)\\b(\\d+(?:\\.\\d+)?)\\s*kwh\\b");
 private static void prune(){
  long cutoff=SystemClock.elapsedRealtime()-3600000;
  items.values().removeIf(x->x.optLong("tick")<cutoff);
 }
 static synchronized String list(){prune();return new JSONArray(items.values()).toString();}
 static synchronized void clear(String id){
  if(id.equals("*"))items.clear();
  else items.values().removeIf(x->id.equals(x.optString("id")));
 }
 public void onListenerDisconnected(){clear("*");}
 public void onNotificationPosted(StatusBarNotification event){
  String pkg=event.getPackageName();
  String type=getSharedPreferences("sources",0).getString(pkg,"");
  if(type.isEmpty()||event.isOngoing()||(event.getNotification().flags&Notification.FLAG_GROUP_SUMMARY)!=0)return;
  try{
   Bundle b=event.getNotification().extras;
   CharSequence body=b.getCharSequence(Notification.EXTRA_BIG_TEXT);
   if(body==null)body=b.getCharSequence(Notification.EXTRA_TEXT);
   if(body==null)return;
   String s=body.toString().trim();
   if(s.isEmpty())return;
   if(type.equals("Bank")){
    Matcher m=money.matcher(s),d=bank.matcher(s);
    if(!m.find()||!d.find()||sensitive.matcher(m.replaceAll(" ")).find())return;
    m.reset();if(!m.find())return;
    s="INR "+m.group(1)+" "+d.group(1);
   }else if(type.equals("Solar")){
    Matcher m=solar.matcher(s);
    if(!m.find()||!s.toLowerCase(Locale.ROOT).matches("(?s).*(today|daily|day yield).*"))return;
    s=m.group(1)+" kWh";
   }else{
    if(sensitive.matcher(s).find())return;
    s=s.substring(0,Math.min(280,s.length()));
   }
   JSONObject entry=new JSONObject().put("type",type).put("source",pkg).put("text",s).put("id",UUID.randomUUID().toString()).put("tick",SystemClock.elapsedRealtime()).put("date",event.getPostTime());
   synchronized(Inbox.class){
    prune();
    if(!type.equals(getSharedPreferences("sources",0).getString(pkg,"")))return;
    items.put(event.getKey(),entry);
    if(items.size()>40)items.remove(items.keySet().iterator().next());
   }
  }catch(RuntimeException|JSONException ignored){}
 }
}
