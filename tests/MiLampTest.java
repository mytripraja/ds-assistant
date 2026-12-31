package app.ds.handoff;
import java.io.*;
public class MiLampTest {
 static void check(boolean p){if(!p)throw new AssertionError();}
 public static void main(String[] args)throws Exception{
  for(String bad:new String[]{"127.0.0.1","1.1.1.1","192.168.1.255","host","172.32.1.2","192.168.2.256"}){
   try{MiLamp.address(bad);throw new AssertionError();}catch(IOException expected){}
  }
  MiLamp.address("192.168.1.4");
  String before="{\"id\":1,\"result\":[\"on\",\"60\"]}\r\n";
  String ack="{\"id\":2,\"result\":[\"ok\"]}\r\n";
  String after="{\"id\":3,\"result\":[\"on\",\"35\"]}\r\n";
  StringWriter w=new StringWriter();
  check(MiLamp.exchange(new StringReader(before),w,"status").equals("on · 60%"));
  check(!w.toString().contains("set_"));
  check(MiLamp.exchange(new StringReader(before+ack+after),w,"35").startsWith("Verified"));
  check(w.toString().contains("set_bright"));
  check(MiLamp.exchange(new StringReader(before+ack+after),w,"off").startsWith("Change unverified"));
  check(MiLamp.exchange(new StringReader(before+ack+after.replace("on","off")),w,"off").startsWith("Verified"));
  StringWriter delayed=new StringWriter();
  String stale=after.replace("35","60");
  String later=after.replace("\"id\":3","\"id\":4");
  check(MiLamp.exchange(new StringReader(before+ack+stale+later),delayed,"35").startsWith("Verified"));
  check(delayed.toString().split("set_bright",-1).length==2);
  check(delayed.toString().split("get_prop",-1).length==4);
  for(String data:new String[]{before+ack,before+after,before+ack+before,""}){
   try{MiLamp.exchange(new StringReader(data),w,"on");throw new AssertionError();}catch(IOException expected){}
  }
  System.out.println("Lamp address, status, change and verification tests passed");
 }
}
