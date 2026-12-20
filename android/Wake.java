package app.ds.personal;
import android.app.*;
import android.content.*;
import android.media.*;
import android.os.*;
import org.vosk.*;
import org.json.JSONObject;
import java.io.*;

public class Wake extends Service {
 volatile boolean running;
 static volatile long pause;
 static void pauseFor(int ms){pause=SystemClock.elapsedRealtime()+ms;}
 NotificationManager nm;
 public IBinder onBind(Intent i){return null;}
 public int onStartCommand(Intent i,int flags,int id){
  if(i==null||"stop".equals(i.getAction())){stopSelf();return START_NOT_STICKY;}
  if(running)return START_NOT_STICKY;
  nm=getSystemService(NotificationManager.class);
  nm.createNotificationChannel(new NotificationChannel("mic","Offline microphone",NotificationManager.IMPORTANCE_LOW));
  nm.createNotificationChannel(new NotificationChannel("wake","DS wake alerts",NotificationManager.IMPORTANCE_HIGH));
  PendingIntent stop=PendingIntent.getService(this,0,new Intent(this,Wake.class).setAction("stop"),PendingIntent.FLAG_IMMUTABLE);
  startForeground(1,new Notification.Builder(this,"mic").setSmallIcon(android.R.drawable.ic_btn_speak_now).setContentTitle("DS · local microphone on").setContentText("Say Hey DS, Hi DS or Hello DS, then pause").setOngoing(true).addAction(new Notification.Action.Builder(null,"Stop",stop).build()).build());
  running=true;
  new Thread(this::listen).start();
  return START_NOT_STICKY;
 }
 void unpack(String path,File target)throws IOException{
  String[] files=getAssets().list(path);
  if(files.length>0){
   target.mkdirs();
   for(String name:files)unpack(path+"/"+name,new File(target,name));
  }else try(InputStream in=getAssets().open(path);OutputStream out=new FileOutputStream(target)){
   byte[] b=new byte[65536];int n;while((n=in.read(b))>0)out.write(b,0,n);
  }
 }
 void alert(String text){
  PendingIntent open=PendingIntent.getActivity(this,2,new Intent(this,Main.class).setAction("wake"),PendingIntent.FLAG_IMMUTABLE);
  nm.notify(2,new Notification.Builder(this,"wake").setContentTitle("DS Assistant").setContentText(text).setSmallIcon(android.R.drawable.ic_btn_speak_now).setContentIntent(open).setAutoCancel(true).build());
 }
 void listen(){
  AudioRecord mic=null;
  try{
   File dir=new File(getFilesDir(),"vosk15"),ready=new File(dir,"ready");
   if(!ready.exists()){unpack("vosk-model-small-en-us-0.15",dir);ready.createNewFile();}
   if(!running)return;
   try(Model model=new Model(dir.getPath());Recognizer rec=new Recognizer(model,16000f,"[\"hey d s\",\"hi d s\",\"hello d s\",\"hey dee ess\",\"hi dee ess\",\"hello dee ess\",\"[unk]\"]")){
    mic=new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION,16000,16,2,Math.max(16384,AudioRecord.getMinBufferSize(16000,16,2)));
    mic.startRecording();short[] samples=new short[3200];
    while(running){
     if(SystemClock.elapsedRealtime()<pause){
      mic.stop();
      while(running&&SystemClock.elapsedRealtime()<pause)Thread.sleep(100);
      if(!running)break;
      mic.startRecording();
     }
     int n=mic.read(samples,0,samples.length);
     if(n<=0)throw new IOException();
     if(!rec.acceptWaveForm(samples,n))continue;
     String text=new JSONObject(rec.getResult()).optString("text").trim();
     if(running&&text.matches("(hey|hi|hello) (dee|d) (ess|s)")){
      pauseFor(3500);
      if(!getSystemService(KeyguardManager.class).isDeviceLocked()&&Main.visible!=null){
       Main a=Main.visible;
       if(a!=null)a.runOnUiThread(a::awaken);
      }else alert("Wake phrase heard. Tap to open DS.");
      continue;
     }
    }
   }
  }catch(Exception|LinkageError e){if(running)alert("Local listener unavailable. Check microphone permissions.");}
  finally{if(mic!=null)mic.release();stopSelf();}
 }
 public void onDestroy(){running=false;super.onDestroy();}
}
