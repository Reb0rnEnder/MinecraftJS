// 1.13.2 (MCP names): per-state IBlockState.isNormalCube bits and random neighbourhoods powered by native World logic
import net.minecraft.block.Block; import net.minecraft.block.state.IBlockState; import net.minecraft.util.math.BlockPos; import net.minecraft.util.EnumFacing;
import net.minecraft.world.IBlockReader; import net.minecraft.fluid.IFluidState; import net.minecraft.tileentity.TileEntity; import java.util.*; import java.nio.file.*;
public class ExtractRedstone1132 {
  static Map<BlockPos, IBlockState> cells = new HashMap<>(); static IBlockState air;
  static IBlockReader acc = new IBlockReader() {
    public TileEntity getTileEntity(BlockPos p) { return null; }
    public IBlockState getBlockState(BlockPos p) { return cells.getOrDefault(p, air); }
    public IFluidState getFluidState(BlockPos p) { return getBlockState(p).getFluidState(); }
  };
  static final EnumFacing[] D = {EnumFacing.DOWN, EnumFacing.UP, EnumFacing.NORTH, EnumFacing.SOUTH, EnumFacing.WEST, EnumFacing.EAST};
  // World.getStrongPower(pos), getRedstonePower, isBlockPowered
  static int strong(BlockPos p) { int n = 0; for (EnumFacing f : D) { BlockPos q = p.offset(f); n = Math.max(n, acc.getBlockState(q).getStrongPower(acc, q, f)); if (n >= 15) return n; } return n; }
  static int power(BlockPos p, EnumFacing f) { IBlockState s = acc.getBlockState(p); return s.isNormalCube() ? strong(p) : s.getWeakPower(acc, p, f); }
  static boolean powered(BlockPos p) { for (EnumFacing f : D) if (power(p.offset(f), f) > 0) return true; return false; }
  public static void main(String[] a) throws Exception {
    net.minecraft.init.Bootstrap.register();
    air = Block.getStateById(0); int count = Integer.parseInt(a[1]); byte[] bits = new byte[(count + 7) / 8]; Map<String, List<Integer>> byName = new HashMap<>();
    for (int i = 0; i < count; i++) { IBlockState s = Block.getStateById(i); cells.clear(); if (s.isNormalCube()) bits[i >> 3] |= 1 << (i & 7); String n = String.valueOf(s.getBlock()); n = n.substring(n.indexOf(':') + 1, n.length() - 1); byName.computeIfAbsent(n, k -> new ArrayList<>()).add(i); }
    Files.writeString(Path.of(a[0]), Base64.getEncoder().encodeToString(bits));
    if (a.length < 5) return;
    String[] pool = {"air","air","air","stone","stone","glass","slime_block","glowstone","tnt","oak_leaves","stone_slab","oak_stairs","soul_sand","hopper","redstone_block","redstone_wire","redstone_wire","redstone_wire","lever","stone_button","oak_button","redstone_torch","redstone_wall_torch","repeater","comparator","observer","stone_pressure_plate","heavy_weighted_pressure_plate","tripwire_hook","detector_rail","daylight_detector","trapped_chest"};
    List<String> names = new ArrayList<>(); for (String n : pool) if (byName.containsKey(n)) names.add(n);
    Random r = new Random(Long.parseLong(a[3])); int cases = Integer.parseInt(a[4]); StringBuilder out = new StringBuilder("[");
    for (int c = 0; c < cases; c++) {
      cells.clear(); StringBuilder cs = new StringBuilder();
      for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) for (int z = -2; z <= 2; z++) { if ((x | y | z) == 0 || Math.abs(x) + Math.abs(y) + Math.abs(z) > 3 || r.nextInt(3) == 0) continue;
        List<Integer> ss = byName.get(names.get(r.nextInt(names.size()))); int id = ss.get(r.nextInt(ss.size())); cells.put(new BlockPos(x, y, z), Block.getStateById(id));
        if (cs.length() > 0) cs.append(','); cs.append('[').append(x).append(',').append(y).append(',').append(z).append(',').append(id).append(']'); }
      if (c > 0) out.append(','); out.append("{\"c\":[").append(cs).append("],\"p\":").append(powered(BlockPos.ORIGIN)).append('}');
    }
    Files.writeString(Path.of(a[2]), out.append(']').toString());
  }
}
