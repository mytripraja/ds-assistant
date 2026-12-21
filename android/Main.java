package app.ds.personal;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.*;
import android.provider.AlarmClock;
import android.speech.*;
import android.webkit.*;
import android.view.*;
import android.widget.Toast;
import java.io.*;
import org.json.JSONObject;

public class Main extends Activity implements RecognitionListener {
 static volatile Main visible;
 volatile int generation;
 android.speech.tts.TextToSpeech tts;
 boolean readyVoice;
 void say(String text,String lang){
  if(text.isEmpty()){if(tts!=null)tts.stop();return;}
  if(!readyVoice||visible!=this||tts.getVoices()==null)return;
  for(android.speech.tts.Voice v:tts.getVoices()){
   if(!v.isNetworkConnectionRequired()&&v.getLocale().getLanguage().equals(lang)&&!v.getFeatures().contains("notInstalled")){
    tts.setVoice(v);
    tts.speak(text,android.speech.tts.TextToSpeech.QUEUE_FLUSH,null,"ds");
    return;
   }
  }
  toast("Install an offline voice in Android speech settings");
 }
 void permissions(){
  java.util.ArrayList<String> list=new java.util.ArrayList<>();
  for(String p:new String[]{android.Manifest.permission.RECORD_AUDIO,android.Manifest.permission.POST_NOTIFICATIONS})
   if(checkSelfPermission(p)!=PackageManager.PERMISSION_GRANTED)list.add(p);
  if(!list.isEmpty())requestPermissions(list.toArray(new String[0]),9);
  else toast("Microphone and notifications allowed");
 }
 public void onRequestPermissionsResult(int code,String[] names,int[] grants){
  super.onRequestPermissionsResult(code,names,grants);
  js("window.permissionStatus?.()");
 }
 WebView web;
 SpeechRecognizer sr;
 ValueCallback<Uri[]> chooser;
 String output;
 volatile String shared="";
 void receive(Intent i){
  if(!Intent.ACTION_SEND.equals(i.getAction())||!"text/plain".equals(i.getType()))return;
  String t=i.getStringExtra(Intent.EXTRA_TEXT);
  if(t!=null&&t.length()<=6000)shared=t;
  else toast("Share a shorter message");
  i.removeExtra(Intent.EXTRA_TEXT);
 }
 boolean waking;
 public void onCreate(Bundle b){
  super.onCreate(b);receive(getIntent());
  tts=new android.speech.tts.TextToSpeech(this,status->readyVoice=status==android.speech.tts.TextToSpeech.SUCCESS);
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
  web=new WebView(this);setContentView(web);
  web.setOnApplyWindowInsetsListener((v,i)->{
   android.graphics.Insets p=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.ime());
   v.setPadding(p.left,p.top,p.right,p.bottom);return i;
  });
  WebSettings s=web.getSettings();
  s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setBlockNetworkLoads(true);
  web.addJavascriptInterface(new Bridge(),"Phone");
  web.setWebViewClient(new WebViewClient(){
   public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
    String path=r.getUrl().getPath();
    try{
     if(!"ds.invalid".equals(r.getUrl().getHost())||!path.matches("/[a-zA-Z0-9.-]+"))throw new IOException();
     String type=path.endsWith(".gguf")?"application/octet-stream":path.endsWith(".wasm")?"application/wasm":path.endsWith(".js")?"application/javascript":path.endsWith(".png")?"image/png":path.endsWith(".html")?"text/html":"application/json";
     return new WebResourceResponse(type,"UTF-8",getAssets().open("desk"+path));
    }catch(Exception e){return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));}
   }
   public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){
    Uri u=r.getUrl();
    if(r.isForMainFrame()&&("mailto".equals(u.getScheme())||"https".equals(u.getScheme())))
      new AlertDialog.Builder(Main.this).setTitle("Open external app?").setMessage("mailto".equals(u.getScheme())?"Open email composer":"Open "+u.getHost()).setPositiveButton("Open",(d,i)->launch(new Intent(Intent.ACTION_VIEW,u))).setNegativeButton("Cancel",null).show();
    return true;
   }
  });
  web.setWebChromeClient(new WebChromeClient(){
   public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> c,FileChooserParams params){
    if(chooser!=null)chooser.onReceiveValue(null);chooser=c;
    startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true),4);return true;
   }
   public void onPermissionRequest(PermissionRequest r){
    if("ds.invalid".equals(r.getOrigin().getHost())&&mic())r.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});else r.deny();
   }
  });
  web.loadUrl("https://ds.invalid/index.html");
  if(!getPreferences(0).getBoolean("asked12",false)){
   getPreferences(0).edit().putBoolean("asked12",true).apply();
   new AlertDialog.Builder(this).setTitle("Enable voice and reminders?")
    .setMessage("DS needs microphone access for dictation and notification permission for local meal reminders. Background listening stays off until you enable it.")
    .setPositiveButton("Continue",(d,i)->permissions()).setNegativeButton("Later",null).show();
  }
 }
 void launch(Intent i){try{startActivity(i);}catch(Exception e){toast("No compatible app available");}}
 void toast(String s){Toast.makeText(this,s,Toast.LENGTH_LONG).show();}
 boolean mic(){
  if(checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED)return true;
  requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO},1);toast("Allow microphone, then tap again");return false;
 }
 void js(String s){web.evaluateJavascript(s,null);}
 void awaken(){if(visible==this)web.postDelayed(()->{if(visible==this)js("window.dsWake?.()");},550);}
 public void onNewIntent(Intent i){super.onNewIntent(i);receive(i);js("window.dsShare?.()");waking="wake".equals(i.getAction());}
 public void onResume(){super.onResume();visible=this;if(waking){waking=false;awaken();}}
 public void onPause(){if(tts!=null)tts.stop();generation++;visible=null;if(sr!=null)sr.cancel();super.onPause();}
 public void onDestroy(){if(tts!=null)tts.shutdown();if(sr!=null)sr.destroy();web.destroy();super.onDestroy();}
 public void onActivityResult(int req,int result,Intent i){
  if(req==5&&result==RESULT_OK&&i!=null&&i.getData()!=null){
   Uri pdf=i.getData();
   try{
    if(!"content".equals(pdf.getScheme())||!"application/pdf".equals(getContentResolver().getType(pdf)))throw new IOException();
    String name="Selected PDF";
    try(android.database.Cursor c=getContentResolver().query(pdf,new String[]{android.provider.OpenableColumns.DISPLAY_NAME},null,null,null)){
     if(c!=null&&c.moveToFirst()&&c.getString(0)!=null)name=c.getString(0);
    }
    AlertDialog dialog=new AlertDialog.Builder(this).setTitle("Check this invoice")
      .setMessage(name+"\n\nCheck the PDF and the recipient. The app you choose will receive this file. Confirm delivery in DS separately.")
      .setNeutralButton("Preview",null).setNegativeButton("Cancel",null)
      .setPositiveButton("Approve sharing",(d,which)->{
       Intent share=new Intent(Intent.ACTION_SEND).setType("application/pdf").putExtra(Intent.EXTRA_STREAM,pdf)
         .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
       share.setClipData(ClipData.newRawUri("Invoice",pdf));
       launch(Intent.createChooser(share,"Share one invoice"));
      }).show();
    dialog.getButton(AlertDialog.BUTTON_NEUTRAL).setOnClickListener(v->launch(new Intent(Intent.ACTION_VIEW).setDataAndType(pdf,"application/pdf").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)));
   }catch(Exception e){toast("Choose an accessible PDF invoice");}
  }
  if(req==4&&chooser!=null){chooser.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,i));chooser=null;}
  if(req==3&&output!=null){
   if(result==RESULT_OK&&i!=null)try(OutputStream os=getContentResolver().openOutputStream(i.getData(),"wt")){
    os.write(output.getBytes("UTF-8"));toast("File saved");
   }catch(Exception e){toast("Save failed");}
   output=null;
  }
 }
 class Bridge {
  @JavascriptInterface public long reminderPlan(String raw){return Reminders.update(Main.this,raw);}
  @JavascriptInterface public boolean remindersAllowed(){return Reminders.enabled(Main.this);}
  @JavascriptInterface public void reminderTest(){runOnUiThread(()->Reminders.show(Main.this));}
  @JavascriptInterface public void askReminders(){runOnUiThread(()->{
   if(checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)
    requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS},9);
   else launch(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName()));
  });}
  @JavascriptInterface public void chooseInvoice(){runOnUiThread(()->{
   try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("application/pdf").addCategory(Intent.CATEGORY_OPENABLE),5);}
   catch(Exception e){toast("PDF picker unavailable");}
  });}
  @JavascriptInterface public void speakText(String text,String lang){runOnUiThread(()->say(text,lang));}
  @JavascriptInterface public void permissionsNow(){runOnUiThread(()->permissions());}
  @JavascriptInterface public boolean notifications(){return Meals.allowed(Main.this);}
  @JavascriptInterface public boolean microphone(){return checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED;}
  @JavascriptInterface public void mealSchedule(String json){Meals.update(Main.this,json);}
  @JavascriptInterface public void testAlert(){runOnUiThread(()->{if(Meals.allowed(Main.this))Meals.show(Main.this,8,"Your local notifications are working.");else permissions();});}
  @JavascriptInterface public void appInfo(){runOnUiThread(()->launch(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName()))));}
  @JavascriptInterface public String alerts(){return Inbox.list();}
  @JavascriptInterface public void dismiss(String id){Inbox.clear(id);}
  @JavascriptInterface public void settings(){runOnUiThread(()->launch(new Intent(android.provider.Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)));}
  @JavascriptInterface public void sources(){runOnUiThread(()->{
   java.util.TreeMap<String,String> choices=new java.util.TreeMap<>();
   for(android.content.pm.ResolveInfo a:getPackageManager().queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER),0)){
    String p=a.activityInfo.packageName;
    if(!p.equals(getPackageName()))choices.put(a.loadLabel(getPackageManager())+" · "+p,p);
   }
   SharedPreferences prefs=getSharedPreferences("sources",0);
   String[] keys=choices.keySet().toArray(new String[0]);
   String[] labels=keys.clone();
   for(int i=0;i<keys.length;i++)labels[i]=prefs.getString(choices.get(keys[i]),"Off")+" · "+keys[i];
   new AlertDialog.Builder(Main.this).setTitle("Choose an app to configure").setItems(labels,(dialog,index)->{
    String p=choices.get(keys[index]);
    String[] types={"Off","Message","Bank","Solar"};
    new AlertDialog.Builder(Main.this).setTitle(p).setItems(types,(a,j)->{
     prefs.edit().putString(p,j==0?"":types[j]).apply();Inbox.clear("*");toast("Updated. Previous previews cleared.");
    }).show();
   }).setNeutralButton("Disable all",(d,i)->{prefs.edit().clear().apply();Inbox.clear("*");}).show();
  });}
  @JavascriptInterface public String pending(){return shared;}
  @JavascriptInterface public void discard(){shared="";}
  @JavascriptInterface public void saveFile(String name,String text){runOnUiThread(()->{
   if(output!=null)return;output=text;
   startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType(name.endsWith(".ics")?"text/calendar":name.endsWith(".json")?"application/json":"text/plain").putExtra(Intent.EXTRA_TITLE,name),3);
  });}
  @JavascriptInterface public void dial(String number){
   if(number!=null&&number.matches("[+]?\\d{7,15}"))runOnUiThread(()->launch(new Intent(Intent.ACTION_DIAL,Uri.fromParts("tel",number,null))));
  }
  @JavascriptInterface public void alarm(int h,int m){runOnUiThread(()->{
   if(h>=0&&h<24&&m>=0&&m<60)launch(new Intent(AlarmClock.ACTION_SET_ALARM).putExtra(AlarmClock.EXTRA_HOUR,h).putExtra(AlarmClock.EXTRA_MINUTES,m).putExtra(AlarmClock.EXTRA_MESSAGE,"DS reminder").putExtra(AlarmClock.EXTRA_SKIP_UI,false));
  });}
  @JavascriptInterface public void wake(boolean enabled){runOnUiThread(()->{
   Intent i=new Intent(Main.this,Wake.class);
   if(!enabled){stopService(i);return;}
   if(visible!=Main.this||!mic())return;
   if(checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS},2);toast("Allow notifications, then tap again");return;}
   if(sr!=null)sr.cancel();
   startForegroundService(i);
  });}
  @JavascriptInterface public void cancel(){runOnUiThread(()->{generation++;if(sr!=null){sr.destroy();sr=null;}});}
  @JavascriptInterface public void hear(String lang){runOnUiThread(()->{
   if(visible!=Main.this||!mic()){onError(-1);return;}
   int ticket=++generation;
   if(lang.startsWith("en")){LocalSpeech.hear(Main.this,ticket);return;}
   if(!SpeechRecognizer.isOnDeviceRecognitionAvailable(Main.this)){onError(-1);return;}
   Wake.pauseFor(20000);
   if(sr==null){sr=SpeechRecognizer.createOnDeviceSpeechRecognizer(Main.this);sr.setRecognitionListener(Main.this);}
   web.postDelayed(()->{if(sr!=null&&visible==Main.this)sr.startListening(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE,lang).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM).putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE,true));},400);
  });}
 }
 public void onResults(Bundle b){Wake.pauseFor(2200);java.util.ArrayList<String> l=b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);if(l==null||l.isEmpty())onError(0);else js("window.dsHeard("+JSONObject.quote(l.get(0))+")");}
 public void onError(int n){Wake.pauseFor(1500);js("window.dsHeard(null)");}
 public void onReadyForSpeech(Bundle b){}
 public void onBeginningOfSpeech(){}
 public void onRmsChanged(float v){}
 public void onBufferReceived(byte[] b){}
 public void onEndOfSpeech(){}
 public void onPartialResults(Bundle b){}
 public void onEvent(int n,Bundle b){}
}
