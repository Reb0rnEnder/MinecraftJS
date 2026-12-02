import java.lang.reflect.*;import java.nio.file.*;import java.util.*;
// Native outline shapes (BlockState.getShape with an empty world) per block state for 1.14.4+ (Mojang names): the boxes
// (toAabbs) and VoxelShape.forAllEdges lines. java ... ExtractOutlines <client.txt> <out.json>
public class ExtractOutlines extends ExtractShadows {
 public static void main(String[] a)throws Exception{
  loadMappings(Path.of(a[0]));
  try{m(c("net.minecraft.SharedConstants"),"tryDetectVersion").invoke(null);}catch(Throwable t){}
  m(c("net.minecraft.server.Bootstrap"),"bootStrap").invoke(null);
  Class<?> block=c("net.minecraft.world.level.block.Block"),state=c("net.minecraft.world.level.block.state.BlockState"),access=c("net.minecraft.world.level.BlockGetter"),pos=c("net.minecraft.core.BlockPos");
  Object origin=pos.getConstructor(int.class,int.class,int.class).newInstance(0,0,0),air=m(block,"stateById",int.class).invoke(null,0);final Object[] cur={air};
  Class<?> fluid=c("net.minecraft.world.level.material.FluidState");
  Object world=Proxy.newProxyInstance(access.getClassLoader(),new Class[]{access},(o,mm,ar)->{
   Object s=ar!=null&&ar.length>0&&origin.equals(ar[0])?cur[0]:air;
   if(mm.getReturnType()==state)return s;
   if(mm.getReturnType()==fluid)return m(state,"getFluidState").invoke(s);
   if(mm.getReturnType()==int.class)return mm.getParameterCount()==0?(mm.getName().equals("hashCode")?0:256):15;
   if(mm.getReturnType()==boolean.class)return false;
   return null;});
  Class<?> shapeCls=c("net.minecraft.world.phys.shapes.VoxelShape"),lineCls=c("net.minecraft.world.phys.shapes.Shapes$DoubleLineConsumer");
  Method edgesM=m(shapeCls,"forAllEdges",lineCls),getShape=m(state,"getShape",access,pos),toAabbs=m(shapeCls,"toAabbs"),isEmpty=m(shapeCls,"isEmpty");
  Class<?> aabb=c("net.minecraft.world.phys.AABB");Field[] fs=new Field[6];String[] nm={"minX","minY","minZ","maxX","maxY","maxZ"};for(int i=0;i<6;i++)fs[i]=f(aabb,nm[i]);
  Object ids=f(block,"BLOCK_STATE_REGISTRY").get(null);int n=(Integer)m(ids.getClass(),"size").invoke(ids);
  StringBuilder sb=new StringBuilder("[");
  for(int id=0;id<n;id++){
   Object s=m(block,"stateById",int.class).invoke(null,id);cur[0]=s;if(id>0)sb.append(',');
   Object shape;try{shape=getShape.invoke(s,world,origin);}catch(Throwable t){sb.append("\"error\"");continue;}
   if((Boolean)isEmpty.invoke(shape)){sb.append("null");continue;}
   StringBuilder b=new StringBuilder();for(Object box:(List<?>)toAabbs.invoke(shape)){if(b.length()>0)b.append(',');b.append('[');for(int i=0;i<6;i++){if(i>0)b.append(',');b.append(fs[i].getDouble(box));}b.append(']');}
   StringBuilder e=new StringBuilder();Object consumer=Proxy.newProxyInstance(lineCls.getClassLoader(),new Class[]{lineCls},(o,mm,ar)->{if(ar!=null&&ar.length==6){if(e.length()>0)e.append(',');e.append('[');for(int i=0;i<6;i++){if(i>0)e.append(',');e.append(ar[i]);}e.append(']');}return null;});
   edgesM.invoke(shape,consumer);
   sb.append("{\"boxes\":[").append(b).append("],\"edges\":[").append(e).append("]}");
  }
  Files.writeString(Path.of(a[1]),sb.append(']').toString());System.out.println("outlines "+n);
 }
}
