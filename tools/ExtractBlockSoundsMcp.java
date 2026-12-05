import java.lang.reflect.*;import java.nio.file.*;import java.util.*;
// Native block sound types (1.8.9 Block.SoundType / 1.12.2-1.13.2 SoundType) per registered block, MCP names.
// Output: {"name":[step, break, place, volume, pitch(, hit, fall)]}
// java -cp <named.jar>:<server.jar>:<libs> ExtractBlockSoundsMcp <out.json>
public class ExtractBlockSoundsMcp {
 static Field f(Class<?> c,String... ns)throws Exception{for(String n:ns)for(Class<?> k=c;k!=null;k=k.getSuperclass())try{Field r=k.getDeclaredField(n);r.setAccessible(true);return r;}catch(NoSuchFieldException e){}throw new NoSuchFieldException(ns[0]);}
 static Object call(Object o,String n)throws Exception{for(Class<?> k=o.getClass();k!=null;k=k.getSuperclass())for(Method m:k.getDeclaredMethods())if(m.getName().equals(n)&&m.getParameterCount()==0){m.setAccessible(true);return m.invoke(o);}throw new NoSuchMethodException(n);}
 static String ev(Object e)throws Exception{if(e==null)return null;if(e instanceof String)return (String)e;return f(e.getClass(),"soundName","name").get(e).toString().replace("minecraft:","");}
 static boolean hasField(Class<?> c,String n){for(Class<?> k=c;k!=null;k=k.getSuperclass())try{k.getDeclaredField(n);return true;}catch(NoSuchFieldException e){}return false;}
 static String q(Object s){return s==null?"null":"\""+s+"\"";}
 public static void main(String[] a)throws Exception{
  try{Class<?> b=Class.forName("net.minecraft.init.Bootstrap");try{b.getMethod("register").invoke(null);}catch(NoSuchMethodException e){b.getMethod("func_151354_b").invoke(null);}}catch(Throwable t){Throwable x=t;while(x.getCause()!=null)x=x.getCause();System.out.println("bootstrap: "+x);}
  Class<?> block=Class.forName("net.minecraft.block.Block");
  Object reg;try{reg=f(block,"REGISTRY","blockRegistry").get(null);}catch(Exception e){reg=f(Class.forName("net.minecraft.util.registry.IRegistry"),"BLOCK","field_212618_g").get(null);}
  Field st=f(block,"blockSoundType","stepSound","soundType");
  Map<String,String> out=new TreeMap<>();
  Set<?> keys;try{keys=(Set<?>)call(reg,"getKeys");}catch(NoSuchMethodException e){keys=(Set<?>)call(reg,"keySet");}
  Method get=null;for(Method m:reg.getClass().getMethods())if((m.getName().equals("getObject")||m.getName().equals("get")||m.getName().equals("func_82594_a"))&&m.getParameterCount()==1&&!m.getParameterTypes()[0].isPrimitive()){get=m;break;}
  for(Object k:keys){Object b=get.invoke(reg,k);Object s=st.get(b);String name=k.toString().replace("minecraft:","");String v;
   try{if(s.getClass().getName().contains("SoundEvent")||!hasField(s.getClass(),"soundName"))throw new NoSuchFieldException();
    // 1.8.9 Block.SoundType: getStepSound / getBreakSound / getPlaceSound strings
    v="["+q(call(s,"getStepSound"))+","+q(call(s,"getBreakSound"))+","+q(call(s,"getPlaceSound"))+","+call(s,"getVolume")+","+call(s,"getFrequency")+"]";
   }catch(NoSuchFieldException e){
    v="["+q(ev(call(s,"getStepSound")))+","+q(ev(call(s,"getBreakSound")))+","+q(ev(call(s,"getPlaceSound")))+","+call(s,"getVolume")+","+call(s,"getPitch")+","+q(ev(call(s,"getHitSound")))+","+q(ev(call(s,"getFallSound")))+"]";}
   out.put(name,v);}
  StringBuilder sb=new StringBuilder("{");for(Map.Entry<String,String> e:out.entrySet()){if(sb.length()>1)sb.append(",\n");sb.append('"').append(e.getKey()).append("\":").append(e.getValue());}
  Files.writeString(Path.of(a[0]),sb.append("}\n").toString());System.out.println("blocks "+out.size());
 }
}
