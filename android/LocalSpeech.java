package app.ds.personal;
import android.media.*;
import android.os.SystemClock;
import org.vosk.*;
import org.json.JSONObject;
import java.io.*;
import android.content.Context;
import android.content.res.AssetManager;
final class LocalSpeech {
 private static Model model;
 static synchronized Model get(Context c)throws IOException{
  if(model==null){
   File dir=new File(c.getFilesDir(),"vosk15"),ready=new File(dir,"ready");
   if(!ready.exists()){unpack(c.getAssets(),"vosk-model-small-en-us-0.15",dir);ready.createNewFile();}
   model=new Model(dir.getPath());
  }
  return model;
 }
 private static void unpack(AssetManager assets,String path,File target)throws IOException{
  String[] ls=assets.list(path);
  if(ls.length>0){
   target.mkdirs();for(String name:ls)unpack(assets,path+"/"+name,new File(target,name));
  }else try(InputStream in=assets.open(path);OutputStream out=new FileOutputStream(target)){
   byte[] b=new byte[65536];int n;while((n=in.read(b))>0)out.write(b,0,n);
  }
 }
 static void hear(Main a,int ticket){
  Wake.pauseFor(30000);
  new Thread(()->{
   AudioRecord mic=null;
   String text="";
   try(Recognizer rec=new Recognizer(get(a),16000f)){
    Thread.sleep(350);
    if(ticket!=a.generation||Main.visible!=a)return;
    mic=new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION,16000,16,2,Math.max(16384,AudioRecord.getMinBufferSize(16000,16,2)));
    mic.startRecording();
    a.runOnUiThread(()->a.toast("Listening now · English"));
    short[] samples=new short[3200];long end=SystemClock.elapsedRealtime()+12000;
    while(ticket==a.generation&&Main.visible==a&&SystemClock.elapsedRealtime()<end){
     int n=mic.read(samples,0,samples.length);
     if(n<=0)break;
     if(rec.acceptWaveForm(samples,n)){
      text=new JSONObject(rec.getResult()).optString("text").trim();
      if(!text.isEmpty())break;
     }
    }
    if(text.isEmpty())text=new JSONObject(rec.getFinalResult()).optString("text").trim();
   }catch(Exception|LinkageError ignored){}
   finally{if(mic!=null)mic.release();}
   String answer=text;
   a.runOnUiThread(()->{
    if(ticket!=a.generation||Main.visible!=a)return;
    Wake.pauseFor(1500);
    a.js("window.dsHeard("+(answer.isEmpty()?"null":JSONObject.quote(answer))+")");
   });
  }).start();
 }
}
