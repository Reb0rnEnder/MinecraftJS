import java.lang.reflect.*;import java.nio.file.*;import java.util.*;import com.google.gson.*;
// Native slot lists for every registered MenuType, built the way the client does (MenuType.create(id, inventory)).
// The player is allocated without its constructor: menu constructors only store it (or read null-safe state).
// java ... ExtractMenus1206 <out.json> <client.txt> <registry-order.json>
public class ExtractMenus1206 extends ExtractCreative1206 {
 static void setField(Class<?> owner,Object target,String name,Object value,Object unsafe)throws Exception{
  Field field=f(owner,name);Class<?> u=Class.forName("sun.misc.Unsafe");
  long offset=(Long)u.getMethod("objectFieldOffset",Field.class).invoke(unsafe,field);
  u.getMethod("putObject",Object.class,long.class,Object.class).invoke(unsafe,target,offset,value);
 }
 public static void main(String[] args)throws Exception{
  loadMappings(Path.of(args[1]));m(c("net.minecraft.SharedConstants"),"tryDetectVersion").invoke(null);m(c("net.minecraft.server.Bootstrap"),"bootStrap").invoke(null);
  Field uf=Class.forName("sun.misc.Unsafe").getDeclaredField("theUnsafe");uf.setAccessible(true);Object unsafe=uf.get(null);
  Object player=Class.forName("sun.misc.Unsafe").getMethod("allocateInstance",Class.class).invoke(unsafe,c("net.minecraft.client.player.RemotePlayer"));
  Class<?> invCls=c("net.minecraft.world.entity.player.Inventory"),playerCls=c("net.minecraft.world.entity.player.Player");
  // BrewingStandMenu, LoomMenu and ItemCombinerMenu read player.level(): give it a client level whose connection
  // carries the vanilla registries and a recipe manager (all their constructors touch)
  java.lang.reflect.Method alloc=Class.forName("sun.misc.Unsafe").getMethod("allocateInstance",Class.class);
  Object rawLookup=m(c("net.minecraft.data.registries.VanillaRegistries"),"createLookup").invoke(null);
  stackRegistries=registryAccess(rawLookup,Path.of(args[2]));
  Object level=alloc.invoke(unsafe,c("net.minecraft.client.multiplayer.ClientLevel")),connection=alloc.invoke(unsafe,c("net.minecraft.client.multiplayer.ClientPacketListener"));
  Object recipes=c("net.minecraft.world.item.crafting.RecipeManager").getConstructor(c("net.minecraft.core.HolderLookup$Provider")).newInstance(stackRegistries);
  setField(c("net.minecraft.client.multiplayer.ClientPacketListener"),connection,"registryAccess",stackRegistries,unsafe);
  setField(c("net.minecraft.client.multiplayer.ClientPacketListener"),connection,"recipeManager",recipes,unsafe);
  setField(c("net.minecraft.client.multiplayer.ClientLevel"),level,"connection",connection,unsafe);
  setField(c("net.minecraft.world.level.Level"),level,"registryAccess",stackRegistries,unsafe);
  setField(c("net.minecraft.world.entity.Entity"),player,"level",level,unsafe);
  Object inventory=invCls.getConstructor(playerCls).newInstance(player);
  Object menus=f(c("net.minecraft.core.registries.BuiltInRegistries"),"MENU").get(null);
  Class<?> slotCls=c("net.minecraft.world.inventory.Slot"),menuCls=c("net.minecraft.world.inventory.AbstractContainerMenu");
  Field slotsF=null;for(Class<?> k=menuCls;k!=null&&slotsF==null;k=k.getSuperclass())try{slotsF=f(k,"slots");}catch(Throwable t){}
  Map<String,Object> out=new TreeMap<>();
  for(Object type:(Iterable<?>)menus){
   String id=m(c("net.minecraft.core.Registry"),"getKey",Object.class).invoke(menus,type).toString();
   Map<String,Object> row=new LinkedHashMap<>();
   try{
    Object menu=m(c("net.minecraft.world.inventory.MenuType"),"create",int.class,invCls).invoke(type,1,inventory);
    List<Object> slots=new ArrayList<>();
    for(Object slot:(List<?>)slotsF.get(menu)){
     Object container=f(slotCls,"container").get(slot);
     int index=(Integer)m(slotCls,"getContainerSlot").invoke(slot);
     slots.add(List.of(f(slotCls,"x").getInt(slot),f(slotCls,"y").getInt(slot),container==inventory?"player":"menu",index,original(slot.getClass())));
    }
    row.put("menu",original(menu.getClass()));row.put("slots",slots);
   }catch(Throwable t){Throwable r=t;while(r.getCause()!=null)r=r.getCause();row.put("error",r.getClass().getSimpleName()+": "+r.getMessage());}
   out.put(id,row);
  }
  Files.writeString(Path.of(args[0]),new GsonBuilder().create().toJson(out));
  System.out.println("Native menus: "+out.size());
 }
}
