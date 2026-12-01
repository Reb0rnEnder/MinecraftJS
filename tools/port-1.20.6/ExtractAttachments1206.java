import java.lang.reflect.*;import java.nio.file.*;import java.util.*;import com.google.gson.*;
// Native EntityAttachments (passenger and vehicle points) of every EntityType's default dimensions, as
// EntityType.Builder.passengerAttachments / vehicleAttachment and the per-type fallbacks produce them.
// java ... ExtractAttachments1206 <out.json> <client.txt>
public class ExtractAttachments1206 extends ExtractCreative1206 {
 public static void main(String[] args)throws Exception{
  loadMappings(Path.of(args[1]));m(c("net.minecraft.SharedConstants"),"tryDetectVersion").invoke(null);m(c("net.minecraft.server.Bootstrap"),"bootStrap").invoke(null);
  Object types=f(c("net.minecraft.core.registries.BuiltInRegistries"),"ENTITY_TYPE").get(null);
  Class<?> typeCls=c("net.minecraft.world.entity.EntityType"),dimCls=c("net.minecraft.world.entity.EntityDimensions"),attCls=c("net.minecraft.world.entity.EntityAttachments"),vec=c("net.minecraft.world.phys.Vec3");
  Class<?> which=c("net.minecraft.world.entity.EntityAttachment");
  Field mapF=f(attCls,"attachments");
  Map<String,Object> out=new TreeMap<>();
  for(Object type:(Iterable<?>)types){
   String id=m(c("net.minecraft.core.Registry"),"getKey",Object.class).invoke(types,type).toString().replace("minecraft:","");
   Object dims=m(typeCls,"getDimensions").invoke(type);
   Object atts=m(dimCls,"attachments").invoke(dims);
   Map<?,?> map=(Map<?,?>)mapF.get(atts);
   Map<String,Object> row=new LinkedHashMap<>();
   row.put("width",m(dimCls,"width").invoke(dims));row.put("height",m(dimCls,"height").invoke(dims));
   for(String k:new String[]{"PASSENGER","VEHICLE"}){
    Object key=f(which,k).get(null);List<Object> pts=new ArrayList<>();
    for(Object p:(List<?>)map.get(key))pts.add(List.of(f(vec,"x").getDouble(p),f(vec,"y").getDouble(p),f(vec,"z").getDouble(p)));
    row.put(k.toLowerCase(),pts);
   }
   out.put(id,row);
  }
  Files.writeString(Path.of(args[0]),new GsonBuilder().create().toJson(out));
  System.out.println("Native attachments: "+out.size());
 }
}
