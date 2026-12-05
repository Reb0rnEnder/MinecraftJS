import java.lang.reflect.*;import java.nio.file.*;import java.util.*;import com.google.gson.Gson;
// 1.13.2 (MCP names): single-neighbour survival tables for blocks that override Block.isValidPosition, the same
// layout as the mojmap tools/ExtractPlacement.java "neighbour" output. Every placement variant (facing, face,
// attachment, half, hanging) is asked with one neighbour set to each block state in turn, air elsewhere, in darkness
// and in full light. java -cp named.jar:server.jar:libs ExtractNeighbourMcp <out.json> <stateCount>
public class ExtractNeighbourMcp {
 public static void main(String[] a)throws Exception{
  Class<?> boot=Class.forName("net.minecraft.init.Bootstrap");boot.getMethod("register").invoke(null);
  Class<?> block=Class.forName("net.minecraft.block.Block"),stateCls=Class.forName("net.minecraft.block.state.IBlockState"),reader=Class.forName("net.minecraft.world.IWorldReaderBase"),pos=Class.forName("net.minecraft.util.math.BlockPos"),fluidCls=Class.forName("net.minecraft.fluid.IFluidState");
  Method byId=block.getMethod("getStateById",int.class),valid=block.getMethod("isValidPosition",stateCls,reader,pos),getBlock=stateCls.getMethod("getBlock"),isAir=stateCls.getMethod("isAir"),fluid=stateCls.getMethod("getFluidState");
  Field regF=Class.forName("net.minecraft.util.registry.IRegistry").getField("BLOCK");Object registry=regF.get(null);
  int count=Integer.parseInt(a[1]);List<Object> states=new ArrayList<>();for(int i=0;i<count;i++)states.add(byId.invoke(null,i));Object air=states.get(0);
  Object origin=pos.getConstructor(int.class,int.class,int.class).newInstance(0,0,0);final Object[] cur={air},nbPos={null},nbState={air};final int[] light={0};
  Object world=Proxy.newProxyInstance(reader.getClassLoader(),new Class[]{reader},(o,m,args)->{Object st=air;if(args!=null&&args.length>0&&pos.isInstance(args[0])){if(origin.equals(args[0]))st=cur[0];else if(args[0].equals(nbPos[0]))st=nbState[0];}
   Class<?> rt=m.getReturnType();if(rt==stateCls)return st;if(rt==fluidCls)return fluid.invoke(st);if(rt==boolean.class)return m.getName().equals("isAirBlock")?isAir.invoke(st):false;if(rt==int.class)return light[0];return null;});
  int[][] offs={{0,-1,0},{0,1,0},{0,0,-1},{0,0,1},{-1,0,0},{1,0,0}};Set<String> keep=Set.of("facing","face","attachment","half","hanging");
  List<Object> patterns=new ArrayList<>();Map<String,Integer> keys=new HashMap<>();Map<String,Object> neighbour=new TreeMap<>();
  Map<Object,Object> defaults=new LinkedHashMap<>();for(Object b:(Iterable<?>)registry)defaults.put(b,block.getMethod("getDefaultState").invoke(b));
  for(Object b:(Iterable<?>)registry){
   if(b.getClass().getMethod("isValidPosition",stateCls,reader,pos).getDeclaringClass()==block)continue;
   String name=registry.getClass().getMethod("getKey",Object.class).invoke(registry,b).toString().replace("minecraft:","");
   Map<String,Object> variants=new LinkedHashMap<>();
   for(Object st:states){if(getBlock.invoke(st)!=b)continue;String s=st.toString();int i=s.indexOf('[');StringBuilder k=new StringBuilder();
    if(i>=0)for(String kv:s.substring(i+1,s.length()-1).split(",")){String key=kv.substring(0,kv.indexOf('='));if(keep.contains(key))k.append(k.length()>0?",":"").append(kv);}
    variants.putIfAbsent(k.toString(),st);}
   Map<String,Object> out=new LinkedHashMap<>();
   for(Map.Entry<String,Object> v:variants.entrySet()){Object st=v.getValue();cur[0]=st;nbPos[0]=null;
    java.util.function.Supplier<Boolean> lives=()->{for(int l:new int[]{0,15}){light[0]=l;try{if((boolean)valid.invoke(b,st,world,origin)){light[0]=0;return true;}}catch(Throwable t){}}light[0]=0;return false;};
    if(lives.get()){out.put(v.getKey(),true);continue;}Map<String,Object> per=new LinkedHashMap<>();
    for(int d=0;d<6;d++){nbPos[0]=pos.getConstructor(int.class,int.class,int.class).newInstance(offs[d][0],offs[d][1],offs[d][2]);boolean any=false;
     for(Object probe:defaults.values()){nbState[0]=probe;if(lives.get()){any=true;break;}}if(!any)continue;
     List<Object> ranges=new ArrayList<>();int start=-1;for(int id=0;id<count;id++){nbState[0]=states.get(id);boolean ok=lives.get();if(ok&&start<0)start=id;if(start>=0&&(!ok||id==count-1)){ranges.add(Arrays.asList(start,ok?id:id-1));start=-1;}}
     if(ranges.isEmpty())continue;String key=new Gson().toJson(ranges);Integer pi=keys.get(key);if(pi==null){pi=patterns.size();keys.put(key,pi);patterns.add(ranges);}per.put(String.valueOf(d),pi);}
    out.put(v.getKey(),per);}
   neighbour.put(name,out);}
  Map<String,Object> res=new LinkedHashMap<>();res.put("soilPatterns",patterns);res.put("neighbour",neighbour);Files.writeString(Path.of(a[0]),new Gson().toJson(res));System.out.println("neighbour tables "+neighbour.size());
 }
}
