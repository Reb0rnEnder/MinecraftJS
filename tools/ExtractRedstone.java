import java.lang.reflect.*;import java.nio.file.*;import java.util.*;
// Native redstone: per-state isRedstoneConductor bits and random neighbourhoods powered by the native block code.
public class ExtractRedstone {
 static Map<String,String> classNames=new HashMap<>(),originalNames=new HashMap<>();
 static Map<String,Map<String,String>> methodNames=new HashMap<>(),fieldNames=new HashMap<>();
 static void loadMappings(Path path)throws Exception{
  String owner=null;
  for(String line:Files.readAllLines(path)){
   if(!line.startsWith(" ")&&line.contains(" -> ")){String[] p=line.substring(0,line.length()-1).split(" -> ");owner=p[0];classNames.put(p[0],p[1]);originalNames.put(p[1],p[0]);}
   else if(owner!=null&&line.startsWith("    ")&&line.contains(" -> ")){
    String[] p=line.trim().split(" -> ");String left=p[0].replaceFirst("^(?:[0-9]+:[0-9]+:)+","");int space=left.indexOf(' ');if(space<0)continue;String member=left.substring(space+1);
    if(member.contains("("))methodNames.computeIfAbsent(owner,k->new HashMap<>()).put(member.substring(0,member.indexOf(')')+1),p[1]);
    else fieldNames.computeIfAbsent(owner,k->new HashMap<>()).put(member,p[1]);
   }
  }
 }
 static String original(Class<?> c){return originalNames.getOrDefault(c.getName(),c.getName());}
 static Method m(Class<?> c,String name,Class<?>...args)throws Exception{
  String key=name+"("+String.join(",",Arrays.stream(args).map(ExtractRedstone::original).toArray(String[]::new))+")";
  for(Class<?> k=c;k!=null;k=k.getSuperclass()){
   String alias=methodNames.getOrDefault(original(k),Map.of()).get(key);if(alias==null)continue;
   Method result=k.getDeclaredMethod(alias,args);result.setAccessible(true);return result;
  }
  return c.getMethod(name,args);
 }
 static Field f(Class<?> c,String name)throws Exception{
  for(Class<?> k=c;k!=null;k=k.getSuperclass()){
   String alias=fieldNames.getOrDefault(original(k),Map.of()).get(name);if(alias==null)continue;
   Field result=k.getDeclaredField(alias);result.setAccessible(true);return result;
  }
  return c.getField(name);
 }

 static Class<?> c(String n)throws Exception{return Class.forName(classNames.getOrDefault(n,n));}static Object call(Object o,String n,Class<?>[] t,Object...a)throws Exception{return m(o.getClass(),n,t).invoke(o,a);}
 static Object getter;static Map<Long,Object> cells=new HashMap<>();static Object air;static Class<?> bp,dir;static Method getState,getSignal,getDirect,conductor,bpX,bpY,bpZ,relative;static Object[] dirs;static boolean maxForm;static Constructor<?> bpNew;
 static final int[][] OFF={{0,-1,0},{0,1,0},{0,0,-1},{0,0,1},{-1,0,0},{1,0,0}};
 static Object rel(Object p,int d)throws Exception{return bpNew.newInstance((int)bpX.invoke(p)+OFF[d][0],(int)bpY.invoke(p)+OFF[d][1],(int)bpZ.invoke(p)+OFF[d][2]);}
 static Object at(Object pos)throws Exception{long k=(((long)(int)bpX.invoke(pos))&0xffff)<<32|(((long)(int)bpY.invoke(pos))&0xffff)<<16|(((long)(int)bpZ.invoke(pos))&0xffff);return cells.getOrDefault(k,air);}
 static int direct(Object p)throws Exception{int n=0;for(int i=0;i<6;i++){Object d=dirs[i],q=rel(p,i);n=Math.max(n,(int)getDirect.invoke(at(q),getter,q,d));if(n>=15)return n;}return n;}
 // Level.getSignal: 1.13-1.15 conductor ? getDirectSignalTo : getSignal; 1.16+ max(getSignal, conductor ? getDirectSignalTo : 0)
 static int signal(Object p,Object d)throws Exception{Object s=at(p);boolean c=(boolean)conductor.invoke(s,getter,p);if(maxForm){int w=(int)getSignal.invoke(s,getter,p,d);return c?Math.max(w,direct(p)):w;}return c?direct(p):(int)getSignal.invoke(s,getter,p,d);}
 static boolean hasNeighborSignal(Object p)throws Exception{for(int i=0;i<6;i++)if(signal(rel(p,i),dirs[i])>0)return true;return false;}
 public static void main(String[] args)throws Exception {
  loadMappings(Path.of(args[1]));
  if(classNames.containsKey("net.minecraft.SharedConstants")){try{m(c("net.minecraft.SharedConstants"),"tryDetectVersion").invoke(null);}catch(NoSuchMethodException ignored){}}
  m(c("net.minecraft.server.Bootstrap"),"bootStrap").invoke(null);
  int count=Integer.parseInt(args[2]);maxForm=args[3].equals("max");
  Class<?> block=c("net.minecraft.world.level.block.Block"),bg=c("net.minecraft.world.level.BlockGetter");bp=c("net.minecraft.core.BlockPos");dir=c("net.minecraft.core.Direction");
  Class<?> stateCls=classNames.containsKey("net.minecraft.world.level.block.state.BlockBehaviour$BlockStateBase")?c("net.minecraft.world.level.block.state.BlockBehaviour$BlockStateBase"):c("net.minecraft.world.level.block.state.BlockState");
  Method get=m(block,"stateById",int.class);
  getSignal=m(stateCls,"getSignal",bg,bp,dir);getDirect=m(stateCls,"getDirectSignal",bg,bp,dir);conductor=m(stateCls,"isRedstoneConductor",bg,bp);
  Class<?> vec=c("net.minecraft.core.Vec3i");bpX=m(vec,"getX");bpY=m(vec,"getY");bpZ=m(vec,"getZ");bpNew=bp.getConstructor(int.class,int.class,int.class);
  Object[] all=dir.getEnumConstants();dirs=new Object[6];for(Object d:all)dirs[((Enum<?>)d).ordinal()]=d; // DOWN UP NORTH SOUTH WEST EAST
  Method fluid=m(stateCls,"getFluidState");
  getter=java.lang.reflect.Proxy.newProxyInstance(bg.getClassLoader(),new Class<?>[]{bg},(proxy,method,a)->{
   if(a!=null&&a.length==1&&bp.isInstance(a[0])){Class<?> r=method.getReturnType();Object s=at(a[0]);if(r.isInstance(s))return s;if(r.getName().equals(classNames.get("net.minecraft.world.level.material.FluidState"))||r.isInstance(fluid.invoke(s)))return fluid.invoke(s);if(!r.isPrimitive()&&!method.isDefault())return null;}
   if(method.isDefault())return java.lang.reflect.InvocationHandler.invokeDefault(proxy,method,a);
   Class<?> r=method.getReturnType();if(r==int.class)return method.getName().length()>0&&a==null?(Object)(classNames.containsKey("net.minecraft.world.level.LevelHeightAccessor")?384:256):0;if(r==boolean.class)return false;if(r==float.class)return 0f;return null;});
  // conductor bits for every state (empty getter at the origin, as the predicates are shape/material based)
  Object origin=bpNew.newInstance(0,0,0);byte[] bits=new byte[(count+7)/8];Map<String,List<Integer>> byName=new HashMap<>();
  air=get.invoke(null,0);
  for(int i=0;i<count;i++){Object s=get.invoke(null,i);cells.clear();if((boolean)conductor.invoke(s,getter,origin))bits[i>>3]|=1<<(i&7);String n=String.valueOf(m(stateCls,"getBlock").invoke(s));n=n.substring(n.indexOf(':')+1,n.length()-1);byName.computeIfAbsent(n,k->new ArrayList<>()).add(i);}
  Files.writeString(Path.of(args[0]),Base64.getEncoder().encodeToString(bits));
  if(args.length<6)return;
  String[] pool={"air","air","air","stone","stone","glass","slime_block","glowstone","tnt","oak_leaves","smooth_stone_slab","oak_stairs","soul_sand","hopper","redstone_block","redstone_wire","redstone_wire","redstone_wire","lever","stone_button","oak_button","redstone_torch","redstone_wall_torch","repeater","comparator","observer","stone_pressure_plate","heavy_weighted_pressure_plate","tripwire_hook","detector_rail","daylight_detector","trapped_chest","lectern","target","lightning_rod","sculk_sensor","calibrated_sculk_sensor"};
  List<String> names=new ArrayList<>();for(String n:pool)if(byName.containsKey(n))names.add(n);
  Random r=new Random(Long.parseLong(args[5]));int cases=Integer.parseInt(args[6]);StringBuilder out=new StringBuilder("[");
  for(int c=0;c<cases;c++){
   cells.clear();StringBuilder cs=new StringBuilder();
   for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++)for(int z=-2;z<=2;z++){if((x|y|z)==0||Math.abs(x)+Math.abs(y)+Math.abs(z)>3||r.nextInt(3)==0)continue;List<Integer> ss=byName.get(names.get(r.nextInt(names.size())));int id=ss.get(r.nextInt(ss.size()));
    cells.put(((long)x&0xffff)<<32|((long)y&0xffff)<<16|((long)z&0xffff),get.invoke(null,id));if(cs.length()>0)cs.append(',');cs.append('[').append(x).append(',').append(y).append(',').append(z).append(',').append(id).append(']');}
   if(c>0)out.append(',');out.append("{\"c\":[").append(cs).append("],\"p\":").append(hasNeighborSignal(origin)).append('}');
  }
  Files.writeString(Path.of(args[4]),out.append(']').toString());
 }
}
