import java.nio.file.*;import java.util.*;import com.google.gson.*;import com.mojang.serialization.*;
// Native ItemStack wire bytes for one customised stack per data component type (and removals / nested stacks).
// Each case's "stack" is parsed with the pinned jar's ItemStack.CODEC through RegistryOps, then encoded with
// ItemStack.STREAM_CODEC. Network-only components (no persistent codec) are applied with "set".
// java ... ExtractComponentStacks1206 <out.json> <client.txt> <registry-order.json> <cases.json>
public class ExtractComponentStacks1206 extends ExtractCreative1206 {
 public static void main(String[] args)throws Exception{
  loadMappings(Path.of(args[1]));m(c("net.minecraft.SharedConstants"),"tryDetectVersion").invoke(null);m(c("net.minecraft.server.Bootstrap"),"bootStrap").invoke(null);
  Object rawLookup=m(c("net.minecraft.data.registries.VanillaRegistries"),"createLookup").invoke(null),lookup=ExtractAdventure1206.blockLookup(ExtractItemUx1206.tooltipLookup(rawLookup));stackRegistries=registryAccess(rawLookup,Path.of(args[2]));
  Object ops=m(c("net.minecraft.resources.RegistryOps"),"create",DynamicOps.class,c("net.minecraft.core.HolderLookup$Provider")).invoke(null,JsonOps.INSTANCE,lookup);
  Codec stackCodec=(Codec)f(c("net.minecraft.world.item.ItemStack"),"CODEC").get(null);
  Class<?> components=c("net.minecraft.core.component.DataComponents"),componentType=c("net.minecraft.core.component.DataComponentType");
  List<Object> out=new ArrayList<>();
  for(JsonElement input:JsonParser.parseString(Files.readString(Path.of(args[3]))).getAsJsonArray()){
   JsonObject entry=input.getAsJsonObject();Map<String,Object> row=new LinkedHashMap<>();row.put("name",entry.get("name").getAsString());
   try{
    Object stack=stackCodec.parse((DynamicOps)ops,entry.get("stack")).getOrThrow();
    if(entry.has("set")){
     String what=entry.get("set").getAsString();
     Object value=what.equals("creative_slot_lock")?f(c("net.minecraft.util.Unit"),"INSTANCE").get(null):f(c("net.minecraft.world.item.component.MapPostProcessing"),entry.get("value").getAsString()).get(null);
     m(c("net.minecraft.world.item.ItemStack"),"set",componentType,Object.class).invoke(stack,f(components,what.toUpperCase(Locale.ROOT)).get(null),value);
    }
    row.put("wire",stack((cur)stack,lookup));
   }catch(Throwable t){Throwable r=t;while(r.getCause()!=null)r=r.getCause();row.put("error",String.valueOf(r.getMessage()));}
   out.add(row);
  }
  Files.writeString(Path.of(args[0]),new GsonBuilder().setPrettyPrinting().create().toJson(Map.of("cases",out)));
  System.out.println("Native component stacks: "+out.size());
 }
}
