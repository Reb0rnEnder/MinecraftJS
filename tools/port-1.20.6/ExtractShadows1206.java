import java.lang.reflect.*;import java.nio.file.*;import java.util.*;import com.google.gson.*;
// Native EntityRenderer.shadowRadius of every registered entity renderer, built the way EntityRenderers does
// (EntityRendererProvider.create with a Context whose model set holds LayerDefinitions.createRoots()).
// java ... ExtractShadows1206 <out.json> <client.txt>
public class ExtractShadows1206 extends ExtractCreative1206 {
 public static void main(String[] args)throws Exception{
  loadMappings(Path.of(args[1]));m(c("net.minecraft.SharedConstants"),"tryDetectVersion").invoke(null);m(c("net.minecraft.server.Bootstrap"),"bootStrap").invoke(null);
  Class<?> setCls=c("net.minecraft.client.model.geom.EntityModelSet");
  Object models=setCls.getConstructor().newInstance();
  Field roots=f(setCls,"roots");roots.set(models,m(c("net.minecraft.client.model.geom.LayerDefinitions"),"createRoots").invoke(null));
  Class<?> ctxCls=c("net.minecraft.client.renderer.entity.EntityRendererProvider$Context");
  Constructor<?> ctor=ctxCls.getDeclaredConstructors()[0];ctor.setAccessible(true);
  Object[] params=new Object[ctor.getParameterCount()];
  // HumanoidArmorLayer reads the armour-trim atlas from the model manager: give it one allocated atlas for any key
  Field uf=Class.forName("sun.misc.Unsafe").getDeclaredField("theUnsafe");uf.setAccessible(true);Object unsafe=uf.get(null);
  Method alloc=Class.forName("sun.misc.Unsafe").getMethod("allocateInstance",Class.class);
  Class<?> managerCls=c("net.minecraft.client.resources.model.ModelManager"),atlasSetCls=c("net.minecraft.client.resources.model.AtlasSet"),entryCls=c("net.minecraft.client.resources.model.AtlasSet$AtlasEntry");
  Constructor<?> entryCtor=entryCls.getDeclaredConstructors()[0];entryCtor.setAccessible(true);
  Object entry=entryCtor.newInstance(alloc.invoke(unsafe,c("net.minecraft.client.renderer.texture.TextureAtlas")),null);
  Object atlasSet=alloc.invoke(unsafe,atlasSetCls),manager=alloc.invoke(unsafe,managerCls);
  Map<Object,Object> any=new HashMap<>(){@Override public Object get(Object k){return entry;}};
  ExtractMenus1206.setField(atlasSetCls,atlasSet,"atlases",any,unsafe);ExtractMenus1206.setField(managerCls,manager,"atlases",atlasSet,unsafe);
  // Context.getModelManager: blockRenderDispatcher.getBlockModelShaper().getModelManager()
  Class<?> dispatcherCls=c("net.minecraft.client.renderer.block.BlockRenderDispatcher"),shaperCls=c("net.minecraft.client.renderer.block.BlockModelShaper");
  Object shaper=alloc.invoke(unsafe,shaperCls),dispatcher=alloc.invoke(unsafe,dispatcherCls);
  ExtractMenus1206.setField(shaperCls,shaper,"modelManager",manager,unsafe);ExtractMenus1206.setField(dispatcherCls,dispatcher,"blockModelShaper",shaper,unsafe);
  for(int i=0;i<params.length;i++){if(ctor.getParameterTypes()[i]==setCls)params[i]=models;if(ctor.getParameterTypes()[i]==dispatcherCls)params[i]=dispatcher;}
  Object ctx=ctor.newInstance(params);
  Class<?> rendererCls=c("net.minecraft.client.renderer.entity.EntityRenderer"),providerCls=c("net.minecraft.client.renderer.entity.EntityRendererProvider");
  Field radius=f(rendererCls,"shadowRadius"),strength=f(rendererCls,"shadowStrength");
  Method create=m(providerCls,"create",ctxCls);
  Object types=f(c("net.minecraft.core.registries.BuiltInRegistries"),"ENTITY_TYPE").get(null);
  Map<?,?> providers=(Map<?,?>)f(c("net.minecraft.client.renderer.entity.EntityRenderers"),"PROVIDERS").get(null);
  Map<String,Object> out=new TreeMap<>();
  for(Map.Entry<?,?> en:providers.entrySet()){
   String id=m(c("net.minecraft.core.Registry"),"getKey",Object.class).invoke(types,en.getKey()).toString().replace("minecraft:","");
   try{Object r=create.invoke(en.getValue(),ctx);out.put(id,List.of(radius.getFloat(r),strength.getFloat(r),original(r.getClass())));}
   catch(Throwable t){Throwable x=t;while(x.getCause()!=null)x=x.getCause();out.put(id,"error: "+x);}
  }
  Map<?,?> players=(Map<?,?>)f(c("net.minecraft.client.renderer.entity.EntityRenderers"),"PLAYER_PROVIDERS").get(null);
  for(Map.Entry<?,?> en:players.entrySet()){
   try{Object r=create.invoke(en.getValue(),ctx);out.put("player:"+en.getKey(),List.of(radius.getFloat(r),strength.getFloat(r),original(r.getClass())));}
   catch(Throwable t){Throwable x=t;while(x.getCause()!=null)x=x.getCause();out.put("player:"+en.getKey(),"error: "+x);}
  }
  Files.writeString(Path.of(args[0]),new GsonBuilder().create().toJson(out));
  System.out.println("Native shadows: "+out.size());
 }
}
