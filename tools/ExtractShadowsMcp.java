import java.lang.reflect.*;import java.nio.file.*;import java.util.*;
// Native Render.shadowSize / shadowOpaque for every renderer RenderManager registers (1.8.9 / 1.12.2, MCP names),
// keyed by the entity's registry name (EntityList).
// java -cp <named.jar>:<libs> ExtractShadowsMcp <out.json>
public class ExtractShadowsMcp {
 static Field f(Class<?> c,String n)throws Exception{for(Class<?> k=c;k!=null;k=k.getSuperclass())try{Field r=k.getDeclaredField(n);r.setAccessible(true);return r;}catch(NoSuchFieldException e){}throw new NoSuchFieldException(n);}
 public static void main(String[] a)throws Exception{
  try{Class.forName("net.minecraft.init.Bootstrap").getMethod("register").invoke(null);}catch(Throwable t){Throwable x=t;while(x.getCause()!=null)x=x.getCause();System.out.println("bootstrap: "+x);}
  Class<?> rm=Class.forName("net.minecraft.client.renderer.entity.RenderManager");
  Constructor<?> k=rm.getDeclaredConstructors()[0];k.setAccessible(true);Object mgr=k.newInstance(new Object[k.getParameterCount()]);
  Map<?,?> map=(Map<?,?>)f(rm,"entityRenderMap").get(mgr);
  Class<?> list=Class.forName("net.minecraft.entity.EntityList");Map<String,String> out=new TreeMap<>();
  Method getKey=null;try{getKey=list.getMethod("getKey",Class.class);}catch(Throwable t){}
  Map<?,?> classToString=null;if(getKey==null)classToString=(Map<?,?>)f(list,"classToStringMapping").get(null);
  Class<?> render=Class.forName("net.minecraft.client.renderer.entity.Render");Field size=f(render,"shadowSize"),opaque=f(render,"shadowOpaque");
  for(Map.Entry<?,?> en:map.entrySet()){Class<?> ec=(Class<?>)en.getKey();Object name=getKey!=null?getKey.invoke(null,ec):classToString.get(ec);
   out.put(name==null?"class:"+ec.getSimpleName():name.toString().replace("minecraft:",""),size.getFloat(en.getValue())+","+opaque.getFloat(en.getValue())+","+en.getValue().getClass().getSimpleName());}
  Map<?,?> skins=(Map<?,?>)f(rm,"skinMap").get(mgr);for(Map.Entry<?,?> en:skins.entrySet())out.put("player:"+en.getKey(),size.getFloat(en.getValue())+","+opaque.getFloat(en.getValue())+",RenderPlayer");
  StringBuilder sb=new StringBuilder("{");for(Map.Entry<String,String> e:out.entrySet()){if(sb.length()>1)sb.append(',');sb.append('"').append(e.getKey()).append("\":\"").append(e.getValue()).append('"');}
  Files.writeString(Path.of(a[0]),sb.append('}').toString());System.out.println("renderers "+out.size());
 }
}
