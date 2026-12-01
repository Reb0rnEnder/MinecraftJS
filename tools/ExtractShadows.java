import java.lang.reflect.*;import java.nio.file.*;import java.util.*;
// Native entity renderer shadow radius/strength for 1.14.4-1.19.4 (mojmap names). Builds each renderer as the game does:
// 1.17+: EntityRenderers.PROVIDERS with an EntityRendererProvider.Context; 1.14-1.16: EntityRenderDispatcher.registerRenderers.
// java -cp <client.jar>:<libs> ExtractShadows <client.txt> <out.json>
public class ExtractShadows {
 static Map<String,String> classNames=new HashMap<>(),originalNames=new HashMap<>();
 static Map<String,Map<String,String>> methodNames=new HashMap<>(),fieldNames=new HashMap<>();
 static void loadMappings(Path path)throws Exception{String owner=null;
  for(String line:Files.readAllLines(path)){
   if(!line.startsWith(" ")&&line.contains(" -> ")){String[] p=line.substring(0,line.length()-1).split(" -> ");owner=p[0];classNames.put(p[0],p[1]);originalNames.put(p[1],p[0]);}
   else if(owner!=null&&line.startsWith("    ")&&line.contains(" -> ")){String[] p=line.trim().split(" -> ");String left=p[0].replaceFirst("^(?:[0-9]+:[0-9]+:)+","");int sp=left.indexOf(' ');if(sp<0)continue;String mem=left.substring(sp+1);
    if(mem.contains("("))methodNames.computeIfAbsent(owner,k->new HashMap<>()).put(mem.substring(0,mem.indexOf(')')+1),p[1]);else fieldNames.computeIfAbsent(owner,k->new HashMap<>()).put(mem,p[1]);}}}
 static String original(Class<?> c){return originalNames.getOrDefault(c.getName(),c.getName());}
 static Class<?> c(String n)throws Exception{return Class.forName(classNames.getOrDefault(n,n));}
 static Method m(Class<?> c,String name,Class<?>...a)throws Exception{String key=name+"("+String.join(",",Arrays.stream(a).map(ExtractShadows::original).toArray(String[]::new))+")";
  for(Class<?> k=c;k!=null;k=k.getSuperclass()){String al=methodNames.getOrDefault(original(k),Map.of()).get(key);if(al==null)continue;Method r=k.getDeclaredMethod(al,a);r.setAccessible(true);return r;}
  Method r=c.getDeclaredMethod(name,a);r.setAccessible(true);return r;}
 static Field f(Class<?> c,String name)throws Exception{for(Class<?> k=c;k!=null;k=k.getSuperclass()){String al=fieldNames.getOrDefault(original(k),Map.of()).get(name);if(al==null)continue;Field r=k.getDeclaredField(al);r.setAccessible(true);return r;}throw new NoSuchFieldException(name);}
 static Object unsafe;static Method alloc;
 static Object allocate(Class<?> k)throws Exception{return alloc.invoke(unsafe,k);}
 static void set(Class<?> owner,Object t,String name,Object v)throws Exception{Field fl=f(owner,name);Class<?> u=Class.forName("sun.misc.Unsafe");long off=(Long)u.getMethod("objectFieldOffset",Field.class).invoke(unsafe,fl);u.getMethod("putObject",Object.class,long.class,Object.class).invoke(unsafe,t,off,v);}
 static Class<?> tryC(String n){try{return c(n);}catch(Throwable t){return null;}}
 public static void main(String[] args)throws Exception{
  loadMappings(Path.of(args[0]));
  Field uf=Class.forName("sun.misc.Unsafe").getDeclaredField("theUnsafe");uf.setAccessible(true);unsafe=uf.get(null);alloc=Class.forName("sun.misc.Unsafe").getMethod("allocateInstance",Class.class);
  try{m(c("net.minecraft.SharedConstants"),"tryDetectVersion").invoke(null);}catch(Throwable t){}
  m(c("net.minecraft.server.Bootstrap"),"bootStrap").invoke(null);
  Class<?> reg=tryC("net.minecraft.core.registries.BuiltInRegistries");Object types=reg!=null?f(reg,"ENTITY_TYPE").get(null):f(c("net.minecraft.core.Registry"),"ENTITY_TYPE").get(null);
  Method key=null;for(Method mm:types.getClass().getMethods())if(mm.getParameterCount()==1&&mm.getReturnType().getName().equals(classNames.get("net.minecraft.resources.ResourceLocation"))&&mm.getParameterTypes()[0]==Object.class){key=mm;break;}
  Class<?> er=c("net.minecraft.client.renderer.entity.EntityRenderer");Field radius=f(er,"shadowRadius"),strength=f(er,"shadowStrength");
  Map<String,String> out=new TreeMap<>();
  Class<?> ctxCls=tryC("net.minecraft.client.renderer.entity.EntityRendererProvider$Context");
  if(ctxCls!=null){
   Class<?> setCls=c("net.minecraft.client.model.geom.EntityModelSet");Object models=allocate(setCls);set(setCls,models,"roots",m(c("net.minecraft.client.model.geom.LayerDefinitions"),"createRoots").invoke(null));
   Constructor<?> ctor=ctxCls.getDeclaredConstructors()[0];ctor.setAccessible(true);Object[] ps=new Object[ctor.getParameterCount()];
   Class<?> disp=tryC("net.minecraft.client.renderer.block.BlockRenderDispatcher"),shaperCls=tryC("net.minecraft.client.renderer.block.BlockModelShaper"),mgrCls=tryC("net.minecraft.client.resources.model.ModelManager");
   Object dispatcher=null;
   if(disp!=null&&mgrCls!=null){Object mgr=allocate(mgrCls);
    try{Class<?> atlasSet=c("net.minecraft.client.resources.model.AtlasSet");Object as=allocate(atlasSet);Object atlas=allocate(c("net.minecraft.client.renderer.texture.TextureAtlas"));
     Class<?> entryCls=tryC("net.minecraft.client.resources.model.AtlasSet$AtlasEntry");Object entry;
     if(entryCls!=null){Constructor<?> ec=entryCls.getDeclaredConstructors()[0];ec.setAccessible(true);Object[] ea=new Object[ec.getParameterCount()];ea[0]=atlas;entry=ec.newInstance(ea);}else entry=atlas;
     Object val=entry;set(atlasSet,as,"atlases",new HashMap<Object,Object>(){@Override public Object get(Object k){return val;}});set(mgrCls,mgr,"atlases",as);}catch(Throwable t){}
    Object shaper=allocate(shaperCls);set(shaperCls,shaper,"modelManager",mgr);dispatcher=allocate(disp);set(disp,dispatcher,"blockModelShaper",shaper);}
   for(int i=0;i<ps.length;i++){Class<?> t=ctor.getParameterTypes()[i];if(t==setCls)ps[i]=models;else if(t==disp)ps[i]=dispatcher;}
   Object ctx=ctor.newInstance(ps);Class<?> prov=c("net.minecraft.client.renderer.entity.EntityRendererProvider");Method create=m(prov,"create",ctxCls);
   Class<?> ers=c("net.minecraft.client.renderer.entity.EntityRenderers");
   for(Map.Entry<?,?> en:((Map<?,?>)f(ers,"PROVIDERS").get(null)).entrySet()){String id=key.invoke(types,en.getKey()).toString().replace("minecraft:","");
    try{Object r=create.invoke(en.getValue(),ctx);out.put(id,radius.getFloat(r)+","+strength.getFloat(r)+","+original(r.getClass()));}catch(Throwable t){Throwable x=t;while(x.getCause()!=null)x=x.getCause();out.put(id,"error "+x);}}
   for(Map.Entry<?,?> en:((Map<?,?>)f(ers,"PLAYER_PROVIDERS").get(null)).entrySet()){try{Object r=create.invoke(en.getValue(),ctx);out.put("player:"+en.getKey(),radius.getFloat(r)+","+strength.getFloat(r)+","+original(r.getClass()));}catch(Throwable t){Throwable x=t;while(x.getCause()!=null)x=x.getCause();out.put("player:"+en.getKey(),"error "+x);}}
  }else{
   Class<?> d=c("net.minecraft.client.renderer.entity.EntityRenderDispatcher");
   Class<?> rmCls=c("net.minecraft.server.packs.resources.ReloadableResourceManager");
   Object rm=java.lang.reflect.Proxy.newProxyInstance(rmCls.getClassLoader(),new Class<?>[]{rmCls},(px,mm,a)->mm.getReturnType()==boolean.class?false:mm.getReturnType()==int.class?0:null);
   Object dispatcher;Map<?,?> rs;
   Class<?> itemRendererCls=c("net.minecraft.client.renderer.entity.ItemRenderer");
   Method rr=null;try{rr=m(d,"registerRenderers",itemRendererCls,rmCls);}catch(Throwable t){}
   if(rr!=null){dispatcher=allocate(d);set(d,dispatcher,"renderers",new HashMap<>());try{set(d,dispatcher,"playerRenderers",new HashMap<>());}catch(Throwable t){}
    try{rr.invoke(dispatcher,null,rm);}catch(Throwable t){Throwable x=t;while(x.getCause()!=null)x=x.getCause();System.out.println("registerRenderers stopped: "+x);}}
   else{Constructor<?> k=null;for(Constructor<?> cc:d.getDeclaredConstructors())if(cc.getParameterCount()==3)k=cc;k.setAccessible(true);
    try{dispatcher=k.newInstance(null,null,rm);}catch(Throwable t){Throwable x=t;while(x.getCause()!=null)x=x.getCause();throw new RuntimeException("dispatcher: "+x);}}
   rs=(Map<?,?>)f(d,"renderers").get(dispatcher);
   // 1.14: renderers keyed by entity class; EntityType's static fields carry the class as their generic argument
   Map<Class<?>,String> byClass=new HashMap<>();Class<?> typeCls=c("net.minecraft.world.entity.EntityType");
   for(Field fl:typeCls.getDeclaredFields())if(Modifier.isStatic(fl.getModifiers())&&fl.getType()==typeCls&&fl.getGenericType() instanceof java.lang.reflect.ParameterizedType pt&&pt.getActualTypeArguments()[0] instanceof Class<?> ec){fl.setAccessible(true);byClass.put(ec,key.invoke(types,fl.get(null)).toString().replace("minecraft:",""));}
   for(Map.Entry<?,?> en:rs.entrySet()){Object r=en.getValue();String id=en.getKey() instanceof Class<?> ec?byClass.getOrDefault(ec,"class:"+original(ec)):key.invoke(types,en.getKey()).toString().replace("minecraft:","");
    out.put(id,radius.getFloat(r)+","+strength.getFloat(r)+","+original(r.getClass()));}
   try{for(Map.Entry<?,?> en:((Map<?,?>)f(d,"playerRenderers").get(dispatcher)).entrySet()){Object r=en.getValue();out.put("player:"+en.getKey(),radius.getFloat(r)+","+strength.getFloat(r)+","+original(r.getClass()));}}catch(Throwable t){}
  }
  StringBuilder sb=new StringBuilder("{");for(Map.Entry<String,String> e:out.entrySet()){if(sb.length()>1)sb.append(',');sb.append('"').append(e.getKey()).append("\":\"").append(e.getValue().replace("\"","'").replace("\\","/")).append('"');}
  Files.writeString(Path.of(args[1]),sb.append('}').toString());System.out.println("renderers "+out.size());
 }
}
