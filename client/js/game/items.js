import {appendAdventureTooltips} from './adventure-tooltip.js';
import {itemComponentValues766} from '../net/item-components-1.20.6.js';
import {ITEM_DATA_766} from './item-data-1.20.6.js';
import{bundleContents,bundleContentWeight}from'./bundle.js';
const attributeKey = name => 'attribute.name.' + name.replace(/^minecraft:/, '').replace(/[A-Z]/g, c => '_' + c.toLowerCase());
// Item metadata helpers: names, tooltips, stack sizes, durability, use actions, tool speeds.
import { simplify } from '../net/nbt.js';
import { blocksByName } from '../world/blocks.js';
import { DEFAULT_TAGS } from './default-tags.js';
import { chatToLegacy } from '../gui/chat.js';
import { appendHoverText766, trimTooltip766 } from './item-hover-text-1.20.6.js';

// Registry names, never legacy item IDs or metadata variants. See items-1.13.2.md for sources.
const FOOD_NAMES = new Set(`apple mushroom_stew bread porkchop cooked_porkchop golden_apple enchanted_golden_apple
  cod salmon tropical_fish pufferfish cooked_cod cooked_salmon cookie melon_slice beef cooked_beef chicken cooked_chicken
  rotten_flesh spider_eye carrot potato baked_potato poisonous_potato golden_carrot pumpkin_pie rabbit cooked_rabbit
  rabbit_stew mutton cooked_mutton chorus_fruit beetroot beetroot_soup dried_kelp honey_bottle`.split(/\s+/));
const SWORDS = new Set(['iron_sword', 'wooden_sword', 'stone_sword', 'diamond_sword', 'golden_sword','netherite_sword']);
const POTIONS = new Set(['potion', 'splash_potion', 'lingering_potion', 'tipped_arrow']);
const SINGLE_LEVEL = new Set(`aqua_affinity binding_curse silk_touch flame infinity channeling mending vanishing_curse`.split(' '));
const resource = (name) => name.includes(':') ? name : 'minecraft:' + name;
const translationKey = (kind, name) => kind + '.' + resource(name).replace(':', '.');
const SHIELD_DYES=['white','orange','magenta','light_blue','yellow','lime','pink','gray','light_gray','cyan','purple','blue','brown','green','red','black'];
export class Items {
  constructor(assets,player=null) {
    this.player=player;
    this.assets = assets;
    // Only item definitions belong here: block IDs and item IDs are different registries.
    this.byId = new Map(assets.data.items.map(d => [d.id, d]));
    this.byName = new Map(assets.data.items.map(d => [d.name, d]));
    this.maps = new Map();
    this.effects = ITEM_DATA_766.effects;
  }

  def(id) { return this.byId.get(id) || null; }

  name(id) { const d = this.def(id); return d ? d.name : 'unknown'; }

  components(item) {return itemComponentValues766(item);}
  component(item,type) {return this.components(item)[type];}
  // 1.20.5+: filled maps carry their id in minecraft:map_id (no legacy tag.map)
  mapId(item) {return this.component(item,'map_id')??this.nbt(item)?.map??0;}
  maxStack(item) {return this.component(item,'max_stack_size')??1;}
  maxDurability(item) {return this.component(item,'max_damage')??0;}
  isDamageable(item) {const c=this.components(item);return !!item&&c.max_damage!==undefined&&c.damage!==undefined&&c.unbreakable===undefined;}
  damage(item) {return Math.max(0,Math.min(this.maxDurability(item),this.component(item,'damage')??0));}
  rarity(item) {
    const base=this.component(item,'rarity')??'common';
    if(!this.enchantments(item,false).length)return base;
    return base==='common'||base==='uncommon'?'rare':base==='rare'?'epic':base;
  }

  nbt(item) {
    if (item?._renderTag !== undefined) return item._renderTag; // Simplified block-entity display stack; never sent as an inventory stack.
    if (!item || !item.nbt) return null;
    if (!item._simple || item._simpleFor !== item.nbt) {
      item._simple = simplify(item.nbt) || {};
      item._simpleFor = item.nbt;
    }
    return item._simple;
  }

  // ItemStack.getDisplayName: custom name, else the translated item name
  displayName(item) {
    const c=this.components(item);
    if(c.custom_name!==undefined)return chatToLegacy(c.custom_name,{parsed:true});
    if(c.item_name!==undefined)return chatToLegacy(c.item_name,{parsed:true});
    const d=this.def(item.id);if(!d)return 'Unknown ('+item.id+')';
    // WrittenBookItem.getName: the book's raw title when it is not blank
    if(d.name==='written_book'){const w=c.written_book_content,title=w?.rawTitle??w?.title?.raw??w?.title;if(typeof title==='string'&&title.trim())return title;}
    if(d.name==='player_head'&&c.profile?.name)return this.assets.translate('block.minecraft.player_head.named',[c.profile.name]);
    if(POTIONS.has(d.name))return this.potionName(item);
    if(d.name==='compass'&&c.lodestone_tracker!==undefined)return this.assets.translate('item.minecraft.lodestone_compass');
    // ShieldItem.getDescriptionId: a base colour names the shield after its dye
    if(d.name==='shield'&&c.base_color!==undefined){const dye=typeof c.base_color==='number'?SHIELD_DYES[c.base_color]:String(c.base_color).replace(/^minecraft:/,'');if(dye)return this.assets.translate('item.minecraft.shield.'+dye);}
    const key=translationKey(this.isBlockItem(item.id)?'block':'item',d.name),translated=this.assets.translate(key);return translated===key?d.displayName:translated;
  }

  potionName(item) { return this.assets.translate(translationKey('item', this.name(item.id)) + '.effect.' + this.potionType(item).name); }

  potionType(item) {
    const c=this.component(item,'potion_contents')||{},id=c.potionId;
    if(id!==undefined&&id!==null)return ITEM_DATA_766.potions[id]||{name:'empty',effects:[]};
    return Object.values(ITEM_DATA_766.potions).find(p=>p.key===c.potion)||{name:'empty',effects:[]};
  }
  potionEffects(item) {
    const c=this.component(item,'potion_contents')||{},base=this.potionType(item).effects.map(e=>({...e}));
    for(const e of c.customEffects||c.custom_effects||[]){const d=e.details||e,raw=e.id,id=typeof raw==='number'?raw:Number(Object.entries(ITEM_DATA_766.registries.mob_effect).find(([,name])=>name===resource(raw))?.[0]);if(this.effects[id])base.push({id,duration:d.duration??0,amplifier:d.amplifier??0,particles:d.showParticles??d.show_particles??true,ambient:d.ambient??false});}
    return base;
  }
  potionColor(item) {const c=this.component(item,'potion_contents')||{};return c.customColor??c.custom_color??this.effectsColor(this.potionEffects(item));}
  effectsColor(effects) {
    let r=0,g=0,b=0,n=0;
    for(const e of effects){if(e.particles===false)continue;const c=this.effects[e.id]?.color??0,w=e.amplifier+1;r+=w*((c>>16)&255);g+=w*((c>>8)&255);b+=w*(c&255);n+=w;}
    return n?((Math.trunc(r/n)<<16)|(Math.trunc(g/n)<<8)|Math.trunc(b/n)):0x385dc6;
  }

  // PotionUtils.addPotionTooltip (durationFactor: potions 1, lingering 0.25, tipped arrows 0.125)
  // numeric MobEffect id for a resource name
  effectId(name) { const n=resource(name),hit=Object.entries(ITEM_DATA_766.registries.mob_effect).find(([,v])=>v===n);return hit?Number(hit[0]):undefined; }

  // PotionContents.addPotionTooltip; `list` replaces the item's own effects (ominous bottle, suspicious stew)
  potionTooltip(item, lines, factor, list = null) {
    const E = this.effects;
    const t = (k, ...a) => this.assets.translate(k, a).trim();
    const effects = list ?? this.potionEffects(item), mods = [];
    if (!effects.length) lines.push('§7' + t('effect.none'));
    for (const e of effects) {
      const def = E[e.id];
      if (!def) continue;
      let s = t(translationKey('effect', def.key));
      for (const [attr, amount, op] of def.modifiers) mods.push([attr, amount * (e.amplifier + 1), op]); // getAttributeModifierAmount
      if (e.amplifier > 0) s = t('potion.withAmplifier',s,t('potion.potency.' + e.amplifier));
      if (e.duration > 20 || e.duration===-1) {
        // Potion.getPotionDurationString -> StringUtils.ticksToElapsedTime
        const ticks = Math.floor(Math.fround(e.duration * factor)), sec = Math.floor(ticks / 20), m = Math.floor(sec / 60), r = sec % 60;
        const hours=Math.floor(m/60),time=e.duration===-1?t('effect.duration.infinite'):(hours?String(hours).padStart(2,'0')+':'+String(m%60).padStart(2,'0'):String(m).padStart(2,'0'))+':'+String(r).padStart(2,'0');s=t('potion.withDuration',s,time);
      }
      lines.push((def.bad ? '§c' : '§9') + s);
    }
    if (!mods.length) return;
    lines.push('');
    lines.push('§5' + t('potion.whenDrank'));
    const fmt = (d) => String(Math.round(d * 100) / 100); // ItemStack.DECIMALFORMAT "#.##"
    for (const [attr, amount, op] of mods) {
      const d = op === 1 || op === 2 ? amount * 100 : amount;
      if (amount > 0) lines.push('§9' + t('attribute.modifier.plus.' + op, fmt(d), t(attributeKey(attr))));
      else if (amount < 0) lines.push('§c' + t('attribute.modifier.take.' + op, fmt(-d), t(attributeKey(attr))));
    }
  }

  // The flattened egg determines its default entity; EntityTag can override the spawn type.
  eggEntity(item) {
    const entity=this.component(item,'entity_data');const data=entity?simplify(entity):null;
    let id = typeof data?.id==='string'?data.id:null;
    if (id && !id.includes(':')) id = 'minecraft:' + id;
    const name = this.name(item.id);
    return id || (name.endsWith('_spawn_egg') ? 'minecraft:' + name.slice(0, -10) : null);
  }

  // EntityList.ENTITY_EGGS: [primary, secondary, translation name] or null
  eggInfo(item) {
    // ItemColors uses the egg item's own colours, even when EntityTag changes what it spawns.
    return ITEM_DATA_766.eggs[resource(this.name(item.id))]||null;
  }
  enchantments(item,stored=this.name(item?.id)==='enchanted_book') {
    if(!item)return [];
    const c=this.component(item,stored?'stored_enchantments':'enchantments');if(!c)return [];
    if(c.levels)return this.sortEnchantments(Object.entries(c.levels).map(([id,lvl])=>({id:resource(id),lvl})));
    return this.sortEnchantments((c.enchantments||[]).map(e=>({id:ITEM_DATA_766.registries.enchantment[e.id],lvl:e.level})).filter(e=>e.id));
  }
  sortEnchantments(list) {const order=ITEM_DATA_766.enchantmentOrder.map(id=>ITEM_DATA_766.registries.enchantment[id]);return list.sort((a,b)=>{const ai=order.indexOf(a.id),bi=order.indexOf(b.id);return (ai<0?Infinity:ai)-(bi<0?Infinity:bi);});}
  isEnchanted(item) {return !!item&&this.enchantments(item,false).length>0;}
  hasEffect(item) {
    if(!item)return false;const c=this.components(item);
    if(c.enchantment_glint_override!==undefined)return c.enchantment_glint_override;
    return this.name(item.id)==='compass'&&c.lodestone_tracker!==undefined||this.isEnchanted(item);
  }

  // Enchantment.getTranslatedName: curses in red, the level unless a single-level enchantment at level 1
  enchantmentName(id, level) {
    const definition = this.assets.data.enchantments.find(e => typeof id === 'number' ? e.id === id : resource(e.name) === resource(id));
    const name = typeof id === 'number' ? definition?.name : id;
    if (!name) return this.assets.translate('enchantment.unknown', [id]);
    const short = name.replace(/^minecraft:/, '');
    let s = this.assets.translate(translationKey('enchantment', name));
    if (short === 'binding_curse' || short === 'vanishing_curse') s = '§c' + s;
    const key = 'enchantment.level.' + level, translated = this.assets.translate(key);
    return level === 1 && (definition ? definition.maxLevel === 1 : SINGLE_LEVEL.has(short)) ? s : s + ' ' + (translated === key ? level : translated);
  }

  enchantLevel(item, id) {
    if (!item) return 0;
    // Numeric IDs use this target registry; gameplay callers use resource names.
    const name = typeof id === 'number' ? this.assets.data.enchantments.find(e => e.id === id)?.name : id;
    const e = name && this.enchantments(item,false).find((x) => x.id === resource(name));
    return e ? e.lvl : 0;
  }

  tooltip(item, advanced = false, creative = false) {
    const c=this.components(item);if(!creative&&Object.hasOwn(c,'hide_tooltip'))return [];
    const rarity=this.rarity(item),color={common:'white',uncommon:'yellow',rare:'aqua',epic:'light_purple'}[rarity]||'white';
    const name=c.custom_name??c.item_name??{text:this.displayName(item)},lines=[chatToLegacy(name,{parsed:true,style:{color,...(c.custom_name!==undefined?{italic:true}:{})}})];
    const t=(key,...args)=>this.assets.translate(key,args),registryName=this.name(item.id);
    // ItemStack.getTooltipLines: a plain filled map shows its id under the name
    if(!advanced&&c.custom_name===undefined&&registryName==='filled_map'&&c.map_id!=null)lines.push('§7'+t('filled_map.id',c.map_id));
    if(!Object.hasOwn(c,'hide_additional_tooltip')){
      if(POTIONS.has(registryName))this.potionTooltip(item,lines,registryName==='lingering_potion'?.25:registryName==='tipped_arrow'?.125:1);
      if(registryName==='bundle'){const weight=bundleContentWeight(item,this);lines.push('§7'+t('item.minecraft.bundle.fullness',Math.trunc(weight),64));lines.bundleTooltip={items:bundleContents(item,this),weight};}
      if(registryName.startsWith('music_disc_'))lines.push('§7'+t(translationKey('item',registryName)+'.desc'));
      if(registryName==='goat_horn'){const instrument=c.instrument,meta=ITEM_DATA_766.instruments[instrument?.instrumentId];if(meta)lines.push('§7'+t('instrument.'+meta.key.replace(':','.')));}
      if(registryName==='crossbow'&&this.chargedProjectiles(item).length){const projectile=this.chargedProjectiles(item)[0];lines.push(t('item.minecraft.crossbow.projectile')+' ['+this.displayName(projectile)+']');if(advanced&&this.name(projectile.id)==='firework_rocket'){const more=[];this.rocketTooltip(this.component(projectile,'fireworks'),more);lines.push(...more.map(s=>'§7  '+s));}}
      if(registryName==='firework_rocket')this.rocketTooltip(c.fireworks,lines);
      appendHoverText766(this,item,lines,{advanced,creative});
      if(registryName==='firework_star'&&c.firework_explosion)this.fireworkTooltip(c.firework_explosion,lines);

    }
    lines.push(...trimTooltip766(this,c.trim,t));
    for(const stored of [true,false]){
      const enchant=this.component(item,stored?'stored_enchantments':'enchantments');
      if(enchant&&(enchant.show_in_tooltip??enchant.showInTooltip??enchant.showTooltip??true))for(const e of this.enchantments(item,stored))lines.push('§7'+this.enchantmentName(e.id,e.lvl));
    }
    const dye=c.dyed_color;if(dye&&(dye.show_in_tooltip??dye.showTooltip??true))lines.push(advanced?'§7'+t('item.color',('#'+(dye.rgb??dye.color).toString(16).toUpperCase())):'§7§o'+t('item.dyed'));
    for(const line of c.lore||[])lines.push(chatToLegacy(line,{parsed:true,style:{color:'dark_purple',italic:true}}));
    this.attributeTooltip(item,lines);
    if(c.unbreakable!==undefined&&(typeof c.unbreakable==='boolean'?c.unbreakable:c.unbreakable.show_in_tooltip??c.unbreakable.showTooltip??true))lines.push('§9'+t('item.unbreakable'));
    appendAdventureTooltips(this,item,lines);
    if(advanced){if(this.isDamageable(item)&&this.damage(item)>0)lines.push(t('item.durability',this.maxDurability(item)-this.damage(item),this.maxDurability(item)));lines.push('§8'+resource(registryName));const n=Object.keys(c).length;if(n)lines.push('§8'+t('item.components',n));}
    // ItemStack.getTooltipLines: items outside the level's enabled features are marked disabled
    {const player=typeof this.player==='function'?this.player():this.player,need=this.def(item.id)?.requiredFeatures,enabled=this.game?.enabledFeatures;if(player&&need?.length&&enabled&&!need.every(f=>enabled.has(f)))lines.push('§c'+t('item.disabled'));}
    return lines;
  }

  rocketTooltip(fireworks,lines) {if(!fireworks)return;const duration=fireworks.flight_duration??fireworks.flightDuration??0;if(duration>0)lines.push('§7'+this.assets.translate('item.minecraft.firework_rocket.flight')+' '+duration);for(const explosion of fireworks.explosions||[])this.fireworkTooltip(explosion,lines,'  ');}

  // FireworkExplosion.addToTooltip / addAdditionalTooltip: a rocket indents each explosion's detail lines with
  // Component.literal("  ") (unstyled) before the gray line; a firework star does not
  fireworkTooltip(explosion,lines,indent='') {
    const t=(key,...args)=>this.assets.translate(key,args),base='item.minecraft.firework_star.',detail=text=>lines.push(indent+'§7'+text);
    lines.push('§7'+t(base+'shape.'+explosion.shape));
    const colors=values=>values.map(c=>t(base+(ITEM_DATA_766.fireworkColors[c]||'custom_color'))).join(', ');
    if(explosion.colors?.length)detail(colors(explosion.colors));
    const fade=explosion.fadeColors??explosion.fade_colors;if(fade?.length)detail(t(base+'fade_to')+' '+colors(fade));
    if(explosion.hasTrail??explosion.has_trail)detail(t(base+'trail'));
    if(explosion.hasTwinkle??explosion.has_twinkle)detail(t(base+'flicker'));
  }

  attributeTooltip(item,lines) {
    const attrs=this.component(item,'attribute_modifiers')||{};if((attrs.show_in_tooltip??attrs.showTooltip??true)===false)return;
    const own=attrs.modifiers??attrs.attributes??[],mods=own.length?own:ITEM_DATA_766.items[item.id]?.defaultAttributes?.modifiers||[],t=(key,...args)=>this.assets.translate(key,args),player=typeof this.player==='function'?this.player():this.player;
    const uuid=v=>Array.isArray(v)?v.map(n=>(n>>>0).toString(16).padStart(8,'0')).join('').replace(/^(........)(....)(....)(....)(............)$/,'$1-$2-$3-$4-$5'):v;
    const groups=['mainhand','offhand','feet','legs','chest','head','body'];
    for(const group of groups){const selected=mods.filter(m=>{const s=(m.slot??'any').replace('_','');return s==='any'||s===group||s==='hand'&&['mainhand','offhand'].includes(group)||s==='armor'&&['feet','legs','chest','head'].includes(group);});if(!selected.length)continue;
      lines.push('','§7'+t('item.modifiers.'+group));
      for(const m of selected){
        const type=m.type??ITEM_DATA_766.registries.attribute[m.typeId],op={add_value:0,add:0,add_multiplied_base:1,multiply_base:1,add_multiplied_total:2,multiply_total:2}[m.operation]??0;
        let value=m.amount??m.value,equal=false;
        if(player&&uuid(m.uuid)===ITEM_DATA_766.baseAttackDamageUuid){value+=(player.attributes?.get('generic.attackDamage')?.value??1)+(this.enchantLevel(item,'sharpness')>0?.5*this.enchantLevel(item,'sharpness')+.5:0);equal=true;}
        else if(player&&uuid(m.uuid)===ITEM_DATA_766.baseAttackSpeedUuid){value+=player.attributes?.get('generic.attackSpeed')?.value??4;equal=true;}
        const amount=op?value*100:type==='minecraft:generic.knockback_resistance'?value*10:value,fmt=Number(amount.toFixed(2)).toString();
        if(equal)lines.push('§2 '+t('attribute.modifier.equals.'+op,fmt,t(attributeKey(type))));
        else if(value>0)lines.push('§9'+t('attribute.modifier.plus.'+op,fmt,t(attributeKey(type))));
        else if(value<0)lines.push('§c'+t('attribute.modifier.take.'+op,Number((-amount).toFixed(2)).toString(),t(attributeKey(type))));
      }
    }
  }

  useAction(item) {
    if(!item)return 'none';const action=ITEM_DATA_766.items[item.id]?.action||'none';
    if(!['none','eat'].includes(action))return action;
    return this.component(item,'food')!==undefined?'eat':'none';
  }
  useDuration(item) {
    if(!item)return 0;const c=this.components(item),name=this.name(item.id),meta=ITEM_DATA_766.items[item.id];
    if(c.food&&['eat','none'].includes(meta?.action))return Math.trunc(Math.fround(Math.fround(c.food.eat_seconds??c.food.secondsToEat??1.6)*20));
    if(name==='crossbow')return this.crossbowChargeDuration(item)+3;
    if(name==='goat_horn'){const instrument=c.instrument;return instrument?.data?.useDuration??ITEM_DATA_766.instruments[instrument?.instrumentId]?.duration??(typeof instrument==='string'?Object.values(ITEM_DATA_766.instruments).find(i=>i.key===instrument)?.duration:undefined)??meta?.duration??0;}
    return meta?.action==='eat'?0:meta?.duration||0;
  }
  isFood(item) {return !!item&&this.component(item,'food')!==undefined;}
  canAlwaysEat(item) {const food=this.component(item,'food');return !!(food?.can_always_eat??food?.canAlwaysEat);}
  crossbowChargeDuration(item) {return 25-5*this.enchantLevel(item,'quick_charge');}
  chargedProjectiles(item) {const value=this.component(item,'charged_projectiles');return value?.projectiles??value??[];}
  crossbowCharged(item) {return this.chargedProjectiles(item).length>0;}

  // 1.20.5+ Tool component (DiggerItem/SwordItem/ShearsItem defaults, or a server-set minecraft:tool):
  // the first rule whose block set holds the block decides. getMiningSpeed falls back to default_mining_speed,
  // isCorrectForDrops to false.
  _toolRule(item, blockDef, key) {
    const tool = item && this.component(item, 'tool');
    if (!tool) return undefined;
    const tags = this.registryTags?.(), id = blockDef.id, name = 'minecraft:' + blockDef.name;
    const holds = (set) => {
      if (Array.isArray(set)) return set.some((e) => typeof e === 'number' ? e === id : holds(e));
      if (typeof set === 'number') return set === id;
      if (typeof set !== 'string') return false;
      if (set[0] !== '#') return (set.includes(':') ? set : 'minecraft:' + set) === name;
      const tag = set.slice(1), full = tag.includes(':') ? tag : 'minecraft:' + tag;
      return tags?.contains ? tags.contains('blocks', full, id) : (DEFAULT_TAGS.blocks[full] || []).includes(id);
    };
    for (const r of tool.rules || []) {
      const v = r[key] ?? (key === 'correct_for_drops' ? r.correctForDrops : undefined);
      if (v !== undefined && holds(r.blocks)) return v;
    }
    return key === 'speed' ? tool.default_mining_speed ?? tool.defaultMiningSpeed ?? 1 : false;
  }

  // ItemStack.getDestroySpeed (Tool.getMiningSpeed; 1 without a tool component)
  strVsBlock(item, blockDef) {
    return this._toolRule(item, blockDef, 'speed') ?? 1;
  }

  // Player.hasCorrectToolForDrops: !requiresCorrectToolForDrops || Tool.isCorrectForDrops
  canHarvest(item, blockDef) {
    if (!blockDef.harvestTools) return true;
    return !!this._toolRule(item, blockDef, 'correct_for_drops');
  }

  blockFor(id) {
    const d = this.def(id);
    // Wheat is harvested grain, not the identically named crop block (wheat_seeds plants that).
    return d && d.name !== 'air' && d.name !== 'wheat' ? blocksByName[d.name] || null : null;
  }

  isBlockItem(id) { return !!this.blockFor(id); }

  updateMap(p) {
    let m = this.maps.get(p.itemDamage);
    if (!m) { m = { colors: new Uint8Array(128 * 128), icons: [], scale: p.scale, version: 0 }; this.maps.set(p.itemDamage, m); }
    m.scale = p.scale;
    m.locked = !!p.locked;
    if(p.icons!==null)m.icons = p.icons;
    if (p.columns > 0 && p.data) {
      for (let i = 0; i < p.columns; i++) {
        for (let j = 0; j < p.rows; j++) {
          m.colors[(p.y + j) * 128 + p.x + i] = p.data[j * p.columns + i];
        }
      }
    }
    m.version++;
  }
}

export { SWORDS, FOOD_NAMES };
