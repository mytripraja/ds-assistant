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
     String type=path.endsWith(".wasm")?"application/wasm":path.endsWith(".js")?"application/javascript":path.endsWith(".png")?"image/png":path.endsWith(".html")?"text/html":"application/json";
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
 public void onPause(){visible=null;if(sr!=null)sr.cancel();super.onPause();}
 public void onDestroy(){if(sr!=null)sr.destroy();web.destroy();super.onDestroy();}
 public void onActivityResult(int req,int result,Intent i){
  if(req==4&&chooser!=null){chooser.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,i));chooser=null;}
  if(req==3&&output!=null){
   if(result==RESULT_OK&&i!=null)try(OutputStream os=getContentResolver().openOutputStream(i.getData(),"wt")){
    os.write(output.getBytes("UTF-8"));toast("File saved");
   }catch(Exception e){toast("Save failed");}
   output=null;
  }
 }
 class Bridge {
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
  @JavascriptInterface public void cancel(){runOnUiThread(()->{if(sr!=null){sr.destroy();sr=null;}});}
  @JavascriptInterface public void hear(String lang){runOnUiThread(()->{
   if(visible!=Main.this||!mic()||!SpeechRecognizer.isOnDeviceRecognitionAvailable(Main.this)){onError(-1);return;}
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
