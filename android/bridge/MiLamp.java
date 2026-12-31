package app.ds.handoff;

import java.net.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.regex.*;

// Yeelight LAN protocol. Only the manually selected private IPv4, fixed port and light operations.
final class MiLamp {
 static InetAddress address(String value) throws IOException {
  String[] parts=value.split("\\.",-1);
  if(parts.length!=4)throw new IOException();
  byte[] raw=new byte[4];
  for(int i=0;i<4;i++){
   if(!parts[i].matches("0|[1-9][0-9]{0,2}")||Integer.parseInt(parts[i])>255)throw new IOException();
   raw[i]=(byte)Integer.parseInt(parts[i]);
  }
  InetAddress a=InetAddress.getByAddress(raw);
  if(!a.isSiteLocalAddress()||(raw[3]&255)==255||raw[3]==0)throw new IOException();
  return a;
 }
 static String request(Reader in,Writer out,int id,String method,String args) throws IOException {
  out.write("{\"id\":"+id+",\"method\":\""+method+"\",\"params\":["+args+"]}\r\n");
  out.flush();
  long start=System.nanoTime();
  StringBuilder line=new StringBuilder();
  for(int i=0;i<16384&&System.nanoTime()-start<4000000000L;i++){
   int c=in.read();
   if(c<0)break;
   if(c!='\n'){line.append((char)c);continue;}
   String response=line.toString().replaceAll("[\\r\\t ]","");
   line.setLength(0);
   String prefix="{\"id\":"+id+",\"result\":[";
   if(response.startsWith(prefix)&&response.endsWith("]}"))return response.substring(prefix.length(),response.length()-2);
   if(response.startsWith("{\"id\":"+id+","))throw new IOException();
  }
  throw new IOException();
 }
 static String state(Reader in,Writer out,int id) throws IOException {
  String response=request(in,out,id,"get_prop","\"power\",\"bright\"");
  Matcher m=Pattern.compile("\"(on|off)\",\"([1-9][0-9]?|100)\"").matcher(response);
  if(!m.matches())throw new IOException();
  return m.group(1)+" · "+m.group(2)+"%";
 }
 static String exchange(Reader in,Writer out,String action) throws IOException {
  String before=state(in,out,1);
  if(action.equals("status"))return before;
  boolean level=action.matches("[1-9][0-9]?|100");
  if(!level&&!action.matches("on|off"))throw new IOException();
  if(level&&before.startsWith("off"))return "Light is off. Turn it on first.";
  String result=request(in,out,2,level?"set_bright":"set_power",(level?action:"\""+action+"\"")+",\"sudden\",0");
  if(!result.equals("\"ok\""))throw new IOException();
  // Poll only the reported state. Never repeat an acknowledged write.
  String after="";
  for(int id=3;id<=5;id++){
   if(id>3){
    try{Thread.sleep(id==4?250:500);}
    catch(InterruptedException e){Thread.currentThread().interrupt();throw new IOException(e);}
   }
   try{after=state(in,out,id);}
   catch(IOException e){if(after.isEmpty())throw e;break;}
   if(level?after.equals("on · "+action+"%"):after.startsWith(action+" "))return "Verified · "+after;
  }
  return "Change unverified · Last report "+after;
 }
 static String run(String ip,String action) throws IOException {
  try(Socket s=new Socket()){
   s.connect(new InetSocketAddress(address(ip),55443),3000);
   s.setSoTimeout(3500);
   return exchange(new BufferedReader(new InputStreamReader(s.getInputStream(),StandardCharsets.UTF_8)),new OutputStreamWriter(s.getOutputStream(),StandardCharsets.UTF_8),action);
  }
 }
}
