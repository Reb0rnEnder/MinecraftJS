import java.lang.reflect.*;import java.nio.file.*;import java.util.*;import java.io.*;import com.google.gson.*;
public class ExtractPlacement {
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
  String key=name+"("+String.join(",",Arrays.stream(args).map(ExtractPlacement::original).toArray(String[]::new))+")";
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
 static List<Double> box(Object b)throws Exception{List<Double> v=new ArrayList<>();for(String n:new String[]{"minX","minY","minZ","maxX","maxY","maxZ"})v.add(f(b.getClass(),n).getDouble(b));return v;}

 static Set<Object> blockTag(String id,Object registry,Map<String,Set<Object>> memo)throws Exception{
  if(memo.containsKey(id))return memo.get(id);Set<Object> values=new LinkedHashSet<>();memo.put(id,values);
  String[] key=id.split(":",2);String name="data/"+key[0]+"/tags/blocks/"+key[1]+".json";
  InputStream resource=ExtractPlacement.class.getClassLoader().getResourceAsStream(name);
  if(resource==null)resource=ExtractPlacement.class.getClassLoader().getResourceAsStream("data/minecraft/datapacks/update_1_20/"+name);
  if(resource==null)resource=ExtractPlacement.class.getClassLoader().getResourceAsStream("data/minecraft/datapacks/update_1_21/"+name);
  if(resource==null)return values; // a tag no loaded pack defines is empty
  try(InputStream input=resource){
   if(input==null)throw new FileNotFoundException(name);JsonObject definition=new JsonParser().parse(new InputStreamReader(input,java.nio.charset.StandardCharsets.UTF_8)).getAsJsonObject();
   for(JsonElement el:definition.getAsJsonArray("values")){String value=el.isJsonObject()?el.getAsJsonObject().get("id").getAsString():el.getAsString();if(value.startsWith("#"))values.addAll(blockTag(value.substring(1),registry,memo));else values.add(m(c("net.minecraft.core.Registry"),"get",c("net.minecraft.resources.ResourceLocation")).invoke(registry,c("net.minecraft.resources.ResourceLocation").getConstructor(String.class).newInstance(value)));}
  }return values;
 }

 public static void main(String[] args)throws Exception{
  loadMappings(Path.of(args[1]));String version=args[3];try{m(c("net.minecraft.SharedConstants"),"tryDetectVersion").invoke(null);}catch(NoSuchMethodException e){}m(c("net.minecraft.server.Bootstrap"),"bootStrap").invoke(null);
  Class<?> block=c("net.minecraft.world.level.block.Block"),state=c("net.minecraft.world.level.block.state.BlockState"),access=c("net.minecraft.world.level.BlockGetter"),reader=c("net.minecraft.world.level.LevelReader"),pos=c("net.minecraft.core.BlockPos");Object origin=pos.getConstructor(int.class,int.class,int.class).newInstance(0,0,0),air=m(block,"stateById",int.class).invoke(null,0);final Object[] current={air};
  Object world=Proxy.newProxyInstance(reader.getClassLoader(),new Class[]{reader},(o,method,a)->{Object st=a!=null&&a.length>0&&origin.equals(a[0])?current[0]:air;if(method.getReturnType()==state)return st;if(method.getReturnType()==boolean.class)return false;if(method.getReturnType()==int.class)return 0;return null;});
  Object registry=f(c(classNames.containsKey("net.minecraft.core.registries.BuiltInRegistries")?"net.minecraft.core.registries.BuiltInRegistries":"net.minecraft.core.Registry"),"BLOCK").get(null);Map<String,Set<Object>> tags=new LinkedHashMap<>();
  if(version.equals("1.16.5")||version.equals("1.17.1")){
   List<?> wrappers=version.equals("1.16.5")?(List<?>)m(c("net.minecraft.tags.BlockTags"),"getWrappers").invoke(null):(List<?>)f(c("net.minecraft.tags.StaticTagHelper"),"wrappers").get(f(c("net.minecraft.tags.BlockTags"),"HELPER").get(null));
   for(Object wrapper:wrappers){String name=m(c("net.minecraft.tags.Tag$Named"),"getName").invoke(wrapper).toString();f(wrapper.getClass(),"tag").set(wrapper,m(c("net.minecraft.tags.Tag"),"fromSet",Set.class).invoke(null,blockTag(name,registry,tags)));}
  }else if(classNames.containsKey("net.minecraft.tags.TagKey")){
   Map<Object,List<Object>> bindings=new LinkedHashMap<>();for(Field tf:c("net.minecraft.tags.BlockTags").getDeclaredFields())if(Modifier.isStatic(tf.getModifiers())&&tf.getType()==c("net.minecraft.tags.TagKey")){tf.setAccessible(true);Object key=tf.get(null);String name=m(c("net.minecraft.tags.TagKey"),"location").invoke(key).toString();List<Object> holders=new ArrayList<>();for(Object value:blockTag(name,registry,tags)){int id=(int)m(c("net.minecraft.core.Registry"),"getId",Object.class).invoke(registry,value);holders.add(((Optional<?>)m(c("net.minecraft.core.Registry"),"getHolder",int.class).invoke(registry,id)).orElseThrow());}bindings.put(key,holders);}m(c("net.minecraft.core.Registry"),"bindTags",Map.class).invoke(registry,bindings);
  }
  int count=Integer.parseInt(args[2]);List<Object> rigid=new ArrayList<>(),replaceable=new ArrayList<>();List<Object> soilStates=new ArrayList<>();
  Method canRigid=m(block,"canSupportRigidBlock",access,pos);Method material=null,replace=null,canBeReplaced=null;
  // 1.20 removed Material: BlockStateBase.canBeReplaced() carries the replaceable property itself
  try{material=m(state,"getMaterial");replace=m(c("net.minecraft.world.level.material.Material"),"isReplaceable");}catch(Throwable t){canBeReplaced=m(state,"canBeReplaced");}
  for(int id=0;id<count;id++){Object st=m(block,"stateById",int.class).invoke(null,id);soilStates.add(st);current[0]=st;rigid.add(canRigid.invoke(null,world,origin));replaceable.add(canBeReplaced!=null?canBeReplaced.invoke(st):replace.invoke(material.invoke(st)));}
  Map<String,Object> rules=new LinkedHashMap<>(),unreviewed=new TreeMap<>();List<Object> patterns=new ArrayList<>();Map<String,Integer> patternKeys=new HashMap<>();
  Class<?> bush=c("net.minecraft.world.level.block.BushBlock"),doublePlant=c("net.minecraft.world.level.block.DoublePlantBlock");Method survive=m(block,"canSurvive",state,reader,pos),below=m(bush,"mayPlaceOn",state,access,pos);
  // canSurvive is declared on Block in early targets, BlockBehaviour later.
  for(Object value:(Iterable<?>)registry){String name=m(c("net.minecraft.core.Registry"),"getKey",Object.class).invoke(registry,value).toString().replace("minecraft:","");Class<?> owner=m(value.getClass(),"canSurvive",state,reader,pos).getDeclaringClass();String declared=original(owner),kind=null;
   for(String[] family:new String[][]{{"BasePressurePlateBlock","plate"},{"BaseRailBlock","rail"},{"CarpetBlock","carpet"},{"WoolCarpetBlock","carpet"},{"HangingRootsBlock","hanging_roots"},{"SporeBlossomBlock","spore_blossom"}})if(declared.equals("net.minecraft.world.level.block."+family[0]))kind=family[1];
   if((owner==bush||owner==doublePlant)&&bush.isInstance(value)&&m(value.getClass(),"mayPlaceOn",state,access,pos).getDeclaringClass()==bush){
    kind=owner==doublePlant?"double_bush":"bush";List<Object> ranges=new ArrayList<>();int start=-1;
    for(int id=0;id<count;id++){Object st=soilStates.get(id);current[0]=st;boolean allowed=(boolean)below.invoke(value,st,world,origin);if(allowed&&start<0)start=id;if(start>=0&&(!allowed||id==count-1)){ranges.add(Arrays.asList(start,allowed?id:id-1));start=-1;}}
    String key=new Gson().toJson(ranges);Integer pattern=patternKeys.get(key);if(pattern==null){pattern=patterns.size();patternKeys.put(key,pattern);patterns.add(ranges);}boolean dirtTag=fieldNames.getOrDefault("net.minecraft.tags.BlockTags",Map.of()).containsKey("DIRT")&&m(value.getClass(),"mayPlaceOn",state,access,pos).getDeclaringClass()==bush;
    rules.put(name,Map.of("kind",kind,"soil",pattern,"dirtTag",dirtTag));continue;
   }
   if(kind!=null)rules.put(name,Map.of("kind",kind));else if(!declared.endsWith(".Block")&&!declared.endsWith(".BlockBehaviour"))unreviewed.put(name,declared);
  }
  // Single-neighbour survival tables for the blocks with their own canSurvive: every placement variant (facing, face,
  // attachment, half, hanging) is asked with one neighbour set to each state in turn and air everywhere else.
  // Directions follow Direction.values(): down, up, north, south, west, east.
  Class<?> fluidCls=c("net.minecraft.world.level.material.FluidState"),dirCls=c("net.minecraft.core.Direction");Method fluidOf=m(state,"getFluidState"),isAirM=m(state,"isAir");int[][] offs={{0,-1,0},{0,1,0},{0,0,-1},{0,0,1},{-1,0,0},{1,0,0}};
  final Object[] nbPos={null},nbState={air};final int[] light={0};
  Object world2=Proxy.newProxyInstance(reader.getClassLoader(),new Class[]{reader},(o,method,a)->{Object st=air;if(a!=null&&a.length>0&&pos.isInstance(a[0])){if(origin.equals(a[0]))st=current[0];else if(a[0].equals(nbPos[0]))st=nbState[0];}
   Class<?> rt=method.getReturnType();if(rt==state)return st;if(rt==fluidCls)return fluidOf.invoke(st);if(rt==boolean.class)return a!=null&&a.length==1&&pos.isInstance(a[0])?isAirM.invoke(st):false;if(rt==int.class)return light[0];return null;});
  // asked in darkness and in full light: crops need light, mushrooms off their soil need darkness
  java.util.function.BiPredicate<Object,Object> lives=(blk,st)->{for(int l:new int[]{0,15}){light[0]=l;try{if((boolean)survive.invoke(blk,st,world2,origin)){light[0]=0;return true;}}catch(Throwable t){}}light[0]=0;return false;};
  Set<String> keep=Set.of("facing","face","attachment","half","hanging");Map<String,Object> neighbour=new TreeMap<>();List<Object> allStates=soilStates;
  Map<String,Object> defaults=new LinkedHashMap<>();for(Object value:(Iterable<?>)registry)defaults.put(m(c("net.minecraft.core.Registry"),"getKey",Object.class).invoke(registry,value).toString(),m(block,"defaultBlockState").invoke(value));
  for(Object value:(Iterable<?>)registry){String name=m(c("net.minecraft.core.Registry"),"getKey",Object.class).invoke(registry,value).toString().replace("minecraft:","");if(!unreviewed.containsKey(name))continue;
   Map<String,Object> variants=new LinkedHashMap<>();
   for(Object st:allStates){if(m(state,"getBlock").invoke(st)!=value)continue;String str=st.toString();int b0=str.indexOf('[');StringBuilder key=new StringBuilder();
    if(b0>=0)for(String kv:str.substring(b0+1,str.length()-1).split(",")){String k=kv.substring(0,kv.indexOf('='));if(keep.contains(k))key.append(key.length()>0?",":"").append(kv);}
    variants.putIfAbsent(key.toString(),st);}
   Map<String,Object> out=new LinkedHashMap<>();
   for(Map.Entry<String,Object> v:variants.entrySet()){Object st=v.getValue();current[0]=st;nbPos[0]=null;boolean base=lives.test(value,st);
    if(base){out.put(v.getKey(),true);continue;}Map<String,Object> per=new LinkedHashMap<>();
    for(int d=0;d<6;d++){nbPos[0]=pos.getConstructor(int.class,int.class,int.class).newInstance(offs[d][0],offs[d][1],offs[d][2]);boolean any=false;
     for(Object probe:defaults.values()){nbState[0]=probe;if(lives.test(value,st)){any=true;break;}}
     if(!any)continue;List<Object> ranges=new ArrayList<>();int start=-1;
     for(int id=0;id<count;id++){nbState[0]=allStates.get(id);boolean ok=lives.test(value,st);if(ok&&start<0)start=id;if(start>=0&&(!ok||id==count-1)){ranges.add(Arrays.asList(start,ok?id:id-1));start=-1;}}
     if(ranges.isEmpty())continue;String k=new Gson().toJson(ranges);Integer pattern=patternKeys.get(k);if(pattern==null){pattern=patterns.size();patternKeys.put(k,pattern);patterns.add(ranges);}per.put(String.valueOf(d),pattern);}
    out.put(v.getKey(),per);}
   neighbour.put(name,out);}
  current[0]=air;
  Files.writeString(Path.of(args[0]),new Gson().toJson(Map.of("rules",rules,"soilPatterns",patterns,"rigidTop",rigid,"replaceable",replaceable,"otherSurvivalClasses",unreviewed,"neighbour",neighbour)));System.out.println("Native placement rule families: "+rules.size()+", state predicates: "+count);
 }
}
