import java.lang.reflect.*;import java.nio.file.*;import java.util.*;
// Native 1.13.2 outline shapes (IBlockState.getShape with an empty world; MCP names): boxes and forEachEdge lines
public class ExtractOutlines113 {
 public static void main(String[] a)throws Exception{
  Class.forName("net.minecraft.init.Bootstrap").getMethod("register").invoke(null);
  Class<?> block=Class.forName("net.minecraft.block.Block"),reader=Class.forName("net.minecraft.world.IBlockReader"),pos=Class.forName("net.minecraft.util.math.BlockPos"),stateCls=Class.forName("net.minecraft.block.state.IBlockState");
  Object ids=block.getField("BLOCK_STATE_IDS").get(null);int n=(Integer)ids.getClass().getMethod("size").invoke(ids);Method byId=ids.getClass().getMethod("getByValue",int.class);
  Object origin=pos.getConstructor(int.class,int.class,int.class).newInstance(0,0,0),air=byId.invoke(ids,0);final Object[] cur={air};
  Class<?> fluid=Class.forName("net.minecraft.fluid.IFluidState");
  Object world=Proxy.newProxyInstance(reader.getClassLoader(),new Class[]{reader},(o,mm,ar)->{Object s=ar!=null&&ar.length>0&&origin.equals(ar[0])?cur[0]:air;
   if(mm.getReturnType()==stateCls)return s;if(mm.getReturnType()==fluid)return stateCls.getMethod("getFluidState").invoke(s);
   if(mm.getReturnType()==int.class)return mm.getName().equals("hashCode")?0:15;if(mm.getReturnType()==boolean.class)return false;return null;});
  Class<?> shape=Class.forName("net.minecraft.util.math.shapes.VoxelShape"),line=Class.forName("net.minecraft.util.math.shapes.VoxelShapes$LineConsumer");
  Method getShape=stateCls.getMethod("getShape",reader,pos),each=shape.getMethod("forEachEdge",line),list=shape.getMethod("toBoundingBoxList"),empty=shape.getMethod("isEmpty");
  StringBuilder sb=new StringBuilder("[");
  for(int id=0;id<n;id++){Object s=byId.invoke(ids,id);cur[0]=s;if(id>0)sb.append(',');if(s==null){sb.append("null");continue;}
   Object sh;try{sh=getShape.invoke(s,world,origin);}catch(Throwable t){sb.append("\"error\"");continue;}
   if((Boolean)empty.invoke(sh)){sb.append("null");continue;}
   StringBuilder b=new StringBuilder();for(Object box:(List<?>)list.invoke(sh)){if(b.length()>0)b.append(',');Class<?> k=box.getClass();b.append('[').append(k.getField("minX").getDouble(box)).append(',').append(k.getField("minY").getDouble(box)).append(',').append(k.getField("minZ").getDouble(box)).append(',').append(k.getField("maxX").getDouble(box)).append(',').append(k.getField("maxY").getDouble(box)).append(',').append(k.getField("maxZ").getDouble(box)).append(']');}
   StringBuilder e=new StringBuilder();Object c=Proxy.newProxyInstance(line.getClassLoader(),new Class[]{line},(o,mm,ar)->{if(ar!=null&&ar.length==6){if(e.length()>0)e.append(',');e.append('[');for(int i=0;i<6;i++){if(i>0)e.append(',');e.append(ar[i]);}e.append(']');}return null;});
   each.invoke(sh,c);sb.append("{\"boxes\":[").append(b).append("],\"edges\":[").append(e).append("]}");}
  Files.writeString(Path.of(a[0]),sb.append(']').toString());System.out.println("outlines "+n);
 }
}
