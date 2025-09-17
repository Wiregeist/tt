const W=1024,H=576;
const ZONES=['Neon Forest','Meme City','Merchant Tower','Rainbow Valley','Rug Swamp','Frozen Void'];
const MAP_KEYS=['forest_map','city_map','tower_map','rainbow_map','swamp_map','void_map'];
const TILE_KEYS=['forest_tiles','city_tiles','tower_tiles','rainbow_tiles','swamp_tiles','void_tiles'];
const BGM_KEYS=['bg_forest','bg_city','bg_tower','bg_rainbow','bg_swamp','bg_void'];

const GAME={
  level:1,exp:0,tokens:0,zone:0,
  gear:{weapon:null,helm:null,cloak:null}, inventory:[],
  base:{hp:60,atk:8,def:3,crit:0.06},
  skills:[{key:'pump',name:'Pump Slash',lvl:1,max:3,desc:'+20% dmg/level'},
          {key:'ribbit',name:'Ribbit Kick',lvl:1,max:3,desc:'+10% party dmg/level'},
          {key:'curve',name:'Infinite Curve',lvl:0,max:1,desc:'Finisher at L5'}],
  codex:{zones:new Set(), enemies:new Set()},
  achievements:{},
  settings:{music:0.25,sfx:0.6,autoplaySpeed:1.0}
};

function snapshot(){ const snap = {...GAME, codex:{zones:[...GAME.codex.zones], enemies:[...GAME.codex.enemies]} }; return JSON.stringify(snap); }
function restore(json){ try{ const data=JSON.parse(json); Object.assign(GAME, data); 
  GAME.codex.zones = new Set(data.codex?.zones||[]); GAME.codex.enemies = new Set(data.codex?.enemies||[]);
}catch(e){} updateUI(); }
function saveSlot(n){ localStorage.setItem('pumpfun_save_'+n, snapshot()); toast('Saved slot '+n); }
function loadSlot(n){ const data=localStorage.getItem('pumpfun_save_'+n); if(data){ restore(data); toast('Loaded slot '+n);} else {toast('No save in slot '+n);} }

function totalStats(){ let {hp,atk,def,crit}=GAME.base;
  const g=GAME.gear; if(g.weapon){atk+=(g.weapon.atk||0);crit+=(g.weapon.crit||0);} if(g.helm){hp+=(g.helm.hp||0);def+=(g.helm.def||0);} if(g.cloak){def+=(g.cloak.def||0);}
  atk*=1+0.2*(GAME.skills[0].lvl-1); atk*=1+0.1*(GAME.skills[1].lvl-1); if(GAME.level>=5) GAME.skills[2].lvl=1;
  return {hp,atk:Math.floor(atk),def,crit:Math.min(0.5,crit)};
}
function gainExp(n){ n=Math.floor(n*GAME.settings.autoplaySpeed); GAME.exp+=n;
  while(GAME.exp>=GAME.level*60){GAME.exp-=GAME.level*60;GAME.level++; playSfx('sfx_level'); toast('Level Up '+GAME.level); unlockAch('lvl'+GAME.level,'Reach Level '+GAME.level); }
  updateUI();
}
function equipAuto(item){ if(!item) return;
  const s=it=>(it?.atk||0)*2+(it?.hp||0)*0.5+(it?.def||0)*1.2+(it?.crit||0)*40;
  const cur=GAME.gear[item.slot]; GAME.inventory.push(item);
  if(!cur||s(item)>s(cur)){ GAME.gear[item.slot]=item; toast('Equipped '+item.name); }
  updateUI();
}
function toast(msg){ const el=document.getElementById('statsPanel'); el.textContent=`${ZONES[GAME.zone]} | ${msg}`; setTimeout(updateUI,1600); }
function updateUI(){
  const s=totalStats();
  document.getElementById('slotWeapon').textContent=GAME.gear.weapon?GAME.gear.weapon.name:'None';
  document.getElementById('slotHelm').textContent=GAME.gear.helm?GAME.gear.helm.name:'None';
  document.getElementById('slotCloak').textContent=GAME.gear.cloak?GAME.gear.cloak.name:'None';
  document.getElementById('statLines').innerHTML=`ATK ${s.atk} | DEF ${s.def} | HP ${s.hp} | CRIT ${(s.crit*100).toFixed(0)}%<br/>LVL ${GAME.level} | EXP ${GAME.exp}/${GAME.level*60} | Tokens ${GAME.tokens}`;
  document.getElementById('skillLines').innerHTML=GAME.skills.map(x=>`${x.name} Lv ${x.lvl}/${x.max} — <small>${x.desc}</small>`).join('<br/>');
  document.getElementById('expFill').style.width=Math.floor((GAME.exp/(GAME.level*60))*100)+'%';
  const el=document.getElementById('statsPanel'); if(el.textContent==='Loading…') el.textContent=ZONES[GAME.zone];
}

// --- Achievements ---
const ACH_LIST=[
  {key:'first_win', name:'First Pump', desc:'Win your first battle.'},
  {key:'lvl5', name:'Pumper V', desc:'Reach Level 5.'},
  {key:'lvl10', name:'Pumper X', desc:'Reach Level 10.'},
  {key:'boss_tower', name:'Merchant Down', desc:'Beat the Merchant King.'},
  {key:'boss_void', name:'Dragon Slayer', desc:'Defeat the Bear Market Dragon.'},
  {key:'tokens_500', name:'Whale-ish', desc:'Collect 500 Tokens.'},
];
function unlockAch(key, label){ if(GAME.achievements[key]) return; GAME.achievements[key]=true; toast('Achievement: '+(label||key)); }
function checkAch(){ if(GAME.tokens>=500) unlockAch('tokens_500'); }

// --- Audio helpers ---
function playSfx(key){ if(window._sfx&&window._sfx[key]) { window._sfx[key].setVolume(GAME.settings.sfx); window._sfx[key].play(); } }
function voice(who){ const map={alon:'voice_alon',pepe:'voice_pepe',wizard:'voice_wizard',dragon:'voice_dragon'}; const k=map[who]; if(window._sfx[k]){ window._sfx[k].setVolume(GAME.settings.sfx); window._sfx[k].play(); } }
function switchBgm(scene){ if(scene._bgm) scene._bgm.stop(); scene._bgm = scene.sound.add(BGM_KEYS[GAME.zone], { loop:true, volume: GAME.settings.music }); scene._bgm.play(); }

// --- Global Controls (HTML buttons) ---
window.openCodex=()=>game.scene.start('Codex');
window.openInv=()=>game.scene.start('Inventory');
window.openAch=()=>game.scene.start('Achievements');
window.openSettings=()=>game.scene.start('Settings');
window.toggleFullscreen=()=>{ const elem=document.documentElement; if(!document.fullscreenElement) elem.requestFullscreen(); else document.exitFullscreen(); };

// --- Scenes ---
class Boot extends Phaser.Scene{
  constructor(){ super('Boot'); }
  preload(){
    // tiles & maps
    this.load.image('forest_tiles','assets/tiles/forest_tiles.png');
    this.load.image('city_tiles','assets/tiles/city_tiles.png');
    this.load.image('tower_tiles','assets/tiles/tower_tiles.png');
    this.load.image('rainbow_tiles','assets/tiles/rainbow_tiles.png');
    this.load.image('swamp_tiles','assets/tiles/swamp_tiles.png');
    this.load.image('void_tiles','assets/tiles/void_tiles.png');
    for(const k of MAP_KEYS){ this.load.tilemapTiledJSON(k,`assets/tiles/${k}.json`); }
    // sprites
    const ss=(k,w,h)=>this.load.spritesheet(k,`assets/sprites/${k}_sheet.png`,{frameWidth:w,frameHeight:h});
    ss('alon',32,32); ss('pepe',32,32);
    for(const x of ['slime','goblin','unicorn','wizard','rugrat','ghost']) ss(x,32,32);
    this.load.spritesheet('dragon','assets/sprites/dragon_sheet.png',{frameWidth:64,frameHeight:64});
    // portraits
    for(const p of ['alon','pepe','slime','goblin','unicorn','wizard','rugrat','ghost','dragon']) this.load.image('p_'+p, `assets/portraits/${p}.png`);
    // particles & ui
    for(const p of ['star','snow','rain','spark']) this.load.image(p,`assets/particles/${p}.png`);
    this.load.image('ui_frame','assets/ui/frame.png');
    // audio
    for(const k of BGM_KEYS) this.load.audio(k,`assets/audio/${k}.wav`);
    for(const sfx of ['sfx_hit','sfx_crit','sfx_loot','sfx_level','sfx_roar','voice_alon','voice_pepe','voice_wizard','voice_dragon']) this.load.audio(sfx,`assets/audio/${sfx}.wav`);
  }
  create(){
    window._sfx={}; for(const s of ['sfx_hit','sfx_crit','sfx_loot','sfx_level','sfx_roar','voice_alon','voice_pepe','voice_wizard','voice_dragon']) window._sfx[s]=this.sound.add(s);
    this.scene.start('Title');
  }
}

class Title extends Phaser.Scene{
  constructor(){ super('Title'); }
  create(){
    const bg = this.add.rectangle(W/2,H/2,W,H,0x071019);
    const title = this.add.text(W/2, H/2-40, 'PUMPFUN RPG', {fontSize:'42px', fill:'#9cf'}).setOrigin(0.5);
    const subtitle = this.add.text(W/2, H/2, 'Idle Adventure • Auto-Play', {fontSize:'18px', fill:'#cfe'}).setOrigin(0.5);
    const btn = this.add.text(W/2, H/2+60, '[ Start ]', {fontSize:'22px', fill:'#fff'}).setOrigin(0.5).setInteractive();
    btn.on('pointerdown', ()=> this.scene.start('Overworld'));
    // cycling bgm preview
    this._idx=0; this.time.addEvent({delay:1200, loop:true, callback:()=>{ this.sound.play(BGM_KEYS[this._idx%6], {volume: GAME.settings.music}); this._idx++; }});
  }
}

class Overworld extends Phaser.Scene{
  constructor(){ super('Overworld'); }
  create(){
    // map
    const mk=MAP_KEYS[GAME.zone], tk=TILE_KEYS[GAME.zone];
    const map=this.make.tilemap({key:mk});
    const tiles=map.addTilesetImage('tiles', tk, 16,16,0,0);
    map.createLayer('Ground', tiles, 0, 0).setScale(2);

    // party
    this.anims.create({key:'walk_alon',frames:this.anims.generateFrameNumbers('alon',{start:0,end:3}),frameRate:6,repeat:-1});
    this.anims.create({key:'walk_pepe',frames:this.anims.generateFrameNumbers('pepe',{start:0,end:3}),frameRate:6,repeat:-1});
    this.alon=this.add.sprite(64,64,'alon',0).setScale(2.2).play('walk_alon');
    this.pepe=this.add.sprite(96,72,'pepe',0).setScale(2.0).play('walk_pepe');
    this.cameras.main.setBounds(0,0,map.widthInPixels*2,map.heightInPixels*2);
    this.cameras.main.startFollow(this.alon,true,0.1,0.1);

    // movement
    this.t = 0;
    this.time.addEvent({delay:120/GAME.settings.autoplaySpeed,loop:true,callback:()=>{
      this.alon.x+=4; this.pepe.x+=4;
      this.alon.y+=(Math.random()<0.5?1:-1)*2; this.pepe.y+=(Math.random()<0.5?1:-1)*2;
    }});

    // weather
    this.p = this.add.particles(['snow','rain','spark'][ (GAME.zone>=5)?0 : (GAME.zone==4?1:2) ]);
    this.p.createEmitter({ x:{min:0,max:W}, y:-10, lifespan: 1600, speedY: {min:60,max:140}, scale:{start:1,end:0}, quantity:6, blendMode:'ADD' });

    // encounters & autosave travel
    this.time.addEvent({delay:8000/GAME.settings.autoplaySpeed,loop:true,callback:()=>{
      const isBoss=[2,4,5].includes(GAME.zone);
      if(isBoss) this.scene.start('Cutscene',{boss:GAME.zone});
      else this.scene.start('Dialogue',{lines:[
        {speaker:'Alon',port:'p_alon',text:ZONES[GAME.zone]+'…'},
        {speaker:'Pepe',port:'p_pepe',text:'Ribbit. The signal is strong.'}], next:'Battle'});
    }});
    this.time.addEvent({delay:60000/GAME.settings.autoplaySpeed,loop:true,callback:()=>{
      GAME.zone=(GAME.zone+1)%6; GAME.codex.zones.add(GAME.zone); saveSlot(1); toast('Traveling to '+ZONES[GAME.zone]); this.scene.restart();
    }});

    switchBgm(this);
    GAME.codex.zones.add(GAME.zone);
    updateUI();
  }
}

class Cutscene extends Phaser.Scene{
  constructor(){ super('Cutscene'); }
  init(d){ this.boss=d.boss; }
  create(){
    const name=ZONES[this.boss];
    const key = this.boss===5 ? 'p_dragon' : (this.boss===4 ? 'p_ghost' : 'p_goblin');
    this.add.rectangle(W/2,H/2,W,H,0x000000,0.4);
    const img=this.add.image(W/2,H/2,key).setScale(3);
    this.cameras.main.zoomTo(1.4, 800); this.cameras.main.pan(W/2,H/2,800);
    voice(this.boss===5?'dragon':'wizard');
    this.add.text(W/2-220,80,`${name} — Boss Approaches`, {fontSize:'22px', fill:'#fff'});
    this.time.delayedCall(1400,()=>{ this.cameras.main.flash(200,255,255,255); this.scene.start('Battle'); });
  }
}

class Dialogue extends Phaser.Scene{
  constructor(){ super('Dialogue'); }
  init(d){ this.lines=d.lines||[]; this.next=d.next||'Overworld'; }
  create(){
    this.add.rectangle(W/2,H-60,W-40,90,0x000000,0.6);
    this.port=this.add.image(40,H-100,'p_alon').setOrigin(0,0);
    this.txt=this.add.text(120,H-90,'',{fontSize:'18px',fill:'#fff',wordWrap:{width:W-160}});
    this.i=0; this.pos=0; this.cur=''; this.t=0; this.advance();
  }
  advance(){
    if(this.i>=this.lines.length){ return this.time.delayedCall(500,()=>this.scene.start(this.next)); }
    const L=this.lines[this.i++];
    this.port.setTexture(L.port||'p_alon');
    this.cur=`${L.speaker}: ${L.text}`;
    this.txt.setText(''); this.pos=0;
    voice(L.speaker==='Pepe'?'pepe':'alon');
  }
  update(_,dt){
    this.t+=dt; if(this.t>24){ this.t=0;
      if(this.pos<this.cur.length){ this.txt.setText(this.txt.text + this.cur[this.pos++]); }
      else { this.time.delayedCall(1100,()=>this.advance()); }
    }
  }
}

class Battle extends Phaser.Scene{
  constructor(){ super('Battle'); }
  create(){
    const s=totalStats();
    this.alon={name:'Alon',hp:s.hp,atk:s.atk,def:s.def,crit:s.crit,spr:this.add.sprite(260,360,'alon',0).setScale(3)};
    this.pepe={name:'Pepe',hp:Math.floor(s.hp*0.7),atk:Math.floor(s.atk*0.65),def:s.def,crit:0.03,spr:this.add.sprite(340,380,'pepe',0).setScale(2.6)};
    this.anims.create({key:'a_alon',frames:this.anims.generateFrameNumbers('alon',{start:0,end:3}),frameRate:7,repeat:-1});
    this.anims.create({key:'a_pepe',frames:this.anims.generateFrameNumbers('pepe',{start:0,end:3}),frameRate:7,repeat:-1});
    this.alon.spr.play('a_alon'); this.pepe.spr.play('a_pepe');

    const pools=[['slime','slime','goblin'],['goblin','goblin','slime'],['goblin','wizard'],['unicorn','wizard'],['rugrat','ghost'],['dragon']];
    const ek = pools[GAME.zone][(Math.random()*pools[GAME.zone].length)|0];
    const scale=[1,1,1.1,1.2,1.3,1.7][GAME.zone];
    const baseHP={slime:44,goblin:54,unicorn:58,wizard:66,rugrat:52,ghost:56,dragon:170},
          baseATK={slime:6,goblin:8,unicorn:7,wizard:10,rugrat:9,ghost:8,dragon:18};
    this.enemy={key:ek,name:ek[0].toUpperCase()+ek.slice(1),hp:Math.floor(baseHP[ek]*scale+GAME.level*6),atk:Math.floor(baseATK[ek]*scale+GAME.level*0.9),
                spr:this.add.sprite(760,350,ek,0).setScale(ek==='dragon'?3:2.6)};
    if(ek!=='dragon'){ this.anims.create({key:'a_enemy',frames:this.anims.generateFrameNumbers(ek,{start:0,end:3}),frameRate:6,repeat:-1}); this.enemy.spr.play('a_enemy'); }
    if(ek==='dragon') playSfx('sfx_roar');

    this.p = this.add.particles('star');
    this.log=this.add.text(40,40,'Encounter: '+this.enemy.name,{fontSize:'18px',fill:'#fff'});
    this.hp=this.add.text(40,70,'',{fontSize:'16px',fill:'#0f0'});
    this.turn=0;
    this.time.addEvent({delay:1300/GAME.settings.autoplaySpeed,loop:true,callback:()=>this.step()});
    GAME.codex.enemies.add(ek);
  }
  burst(x,y,tint=0xffff66,qty=8,speed=80,life=400){ const em=this.p.createEmitter({x,y, speed:{min:-speed,max:speed}, angle:{min:0,max:360}, lifespan:life, quantity:qty, scale:{start:1,end:0}, tint}); this.time.delayedCall(life+20,()=>em.stop()); }
  step(){
    const alive=c=>c.hp>0;
    if(this.enemy.hp<=0) return this.win();
    if(!alive(this.alon)&&!alive(this.pepe)) return this.lose();

    if(this.turn%2===0){
      // party turn
      let dmg=0;
      for(const c of [this.alon,this.pepe].filter(alive)){
        let hit=Math.max(1, c.atk - Math.floor(this.enemy.atk*0.2));
        const crit = Math.random()<c.crit;
        if(crit){ hit=Math.floor(hit*1.8); this.burst(this.enemy.spr.x,this.enemy.spr.y-20,0xffff66,10,100,450); playSfx('sfx_crit'); voice('alon'); }
        else playSfx('sfx_hit');
        dmg+=hit;
      }
      if(GAME.skills[2].lvl && Math.random()<0.15){ dmg += 15 + Math.floor(GAME.level*1.5); this.cameras.main.shake(120,0.003); }
      this.enemy.hp -= Math.floor(dmg*GAME.settings.autoplaySpeed);
      this.log.setText(`Party deals ${dmg}.`);
    } else {
      // enemy abilities/rules
      let text='';
      switch(this.enemy.key){
        case 'unicorn':
          if(Math.random()<0.3){ const heal=8+Math.floor(GAME.level*0.5); this.enemy.hp+=heal; text='Unicorn heals '+heal+'!'; break; }
        case 'wizard':
          if(Math.random()<0.25){ const tgt=Math.random()<0.6?this.alon:this.pepe; const hit=this.enemy.atk+4; tgt.hp-=hit; text='Wizard beam '+hit+'!'; this.cameras.main.flash(120,180,150,255); voice('wizard'); break; }
        case 'rugrat':
          if(Math.random()<0.3){ const steal=5; GAME.tokens=Math.max(0,GAME.tokens-steal); text='Rug Rat steals '+steal+' tokens!'; break; }
        case 'ghost':
          if(Math.random()<0.25){ const drain=10; GAME.exp=Math.max(0,GAME.exp-drain); text='Ghost drains '+drain+' EXP!'; break; }
        case 'dragon':
          if(Math.random()<0.35){ const chill=this.enemy.atk+6; this.alon.hp-=chill; this.pepe.hp-=Math.floor(chill*0.7); text='Dragon ice breath!'; this.cameras.main.shake(160,0.004); voice('dragon'); break; }
      }
      if(!text){ const tgt=Math.random()<0.7?this.alon:this.pepe; const hit=Math.max(1,this.enemy.atk-(tgt.def||0)); tgt.hp-=hit; text=`${this.enemy.name} hits ${tgt.name} for ${hit}.`; playSfx('sfx_hit'); }
      this.log.setText(text);
    }
    this.turn++;
    this.hp.setText(`Alon HP ${this.alon.hp} | Pepe HP ${this.pepe.hp} | Enemy HP ${this.enemy.hp}`);
  }
  win(){
    const B=[{t:16,e:28},{t:18,e:30},{t:24,e:36},{t:26,e:42},{t:30,e:48},{t:38,e:64}][GAME.zone];
    GAME.tokens += Math.floor((B.t + GAME.level*2) * GAME.settings.autoplaySpeed);
    gainExp(B.e + Math.floor(GAME.level*3));
    checkAch(); if(GAME.zone===2) unlockAch('boss_tower'); if(GAME.zone===5) unlockAch('boss_void');
    const loot=this.rollLoot(); equipAuto(loot);
    this.burst(this.enemy.spr.x,this.enemy.spr.y-10,0x66ff99,12,70,600); playSfx('sfx_loot');
    unlockAch('first_win','Win your first battle.');
    this.log.setText(`Victory! +${B.t} Tokens, +${B.e} EXP${loot?' — Loot: '+loot.name:''}`);
    this.time.delayedCall(1500/GAME.settings.autoplaySpeed, ()=> this.scene.start('Overworld'));
  }
  lose(){ this.log.setText('Defeat... recovering.'); if(GAME.level>1) GAME.level--; this.time.delayedCall(1500/GAME.settings.autoplaySpeed, ()=> this.scene.start('Overworld')); }
  rollLoot(){
    const slots=['weapon','helm','cloak']; const slot=slots[(Math.random()*slots.length)|0];
    const names={weapon:['Curve Blade','Rocket Saber','Rainbow Edge'],helm:['SAFU Helm','Wizard Hood','Frozen Crown'],cloak:['Cloak of Pump','Degen Cape','Void Mantle']};
    const name=names[slot][(Math.random()*3)|0]; const it={slot,name};
    if(slot==='weapon'){ it.atk=2+((Math.random()*3)|0); if(Math.random()<0.3) it.crit=0.05; }
    if(slot==='helm'){ it.hp=10+((Math.random()*8)|0); it.def=1+((Math.random()*2)|0); }
    if(slot==='cloak'){ it.def=1+((Math.random()*3)|0); }
    if(Math.random()<0.18) return null; return it;
  }
}

class Codex extends Phaser.Scene{
  constructor(){ super('Codex'); }
  create(){
    const bg=this.add.rectangle(W/2,H/2,W-100,H-120,0x000000,0.75);
    this.add.text(W/2,80,'Codex', {fontSize:'28px', fill:'#fff'}).setOrigin(0.5);
    const zones=[...GAME.codex.zones].sort().map(i=>ZONES[i]).join(', ')||'—';
    const enemies=[...GAME.codex.enemies].sort().join(', ')||'—';
    this.add.text(120,140, 'Zones visited:\n'+zones, {fontSize:'16px', fill:'#cff', wordWrap:{width:W-240}});
    this.add.text(120,260, 'Enemies discovered:\n'+enemies, {fontSize:'16px', fill:'#ffc', wordWrap:{width:W-240}});
    const btn=this.add.text(W/2,H-80,'[ Close ]',{fontSize:'20px',fill:'#fff'}).setOrigin(0.5).setInteractive();
    btn.on('pointerdown', ()=> this.scene.stop());
  }
}

class Inventory extends Phaser.Scene{
  constructor(){ super('Inventory'); }
  create(){
    const bg=this.add.rectangle(W/2,H/2,W-100,H-120,0x000000,0.75);
    this.add.text(W/2,80,'Inventory', {fontSize:'28px', fill:'#fff'}).setOrigin(0.5);
    let y=130; if(GAME.inventory.length===0) this.add.text(140,y,'(No items yet)',{fontSize:'16px',fill:'#ccc'});
    for(const it of GAME.inventory.slice(-15).reverse()){
      this.add.text(120,y,`• ${it.name}  [${it.slot}]  ${it.atk?'ATK+'+it.atk+' ':''}${it.hp?'HP+'+it.hp+' ':''}${it.def?'DEF+'+it.def+' ':''}${it.crit?('CRIT+'+Math.round(it.crit*100)+'%'):''}`,{fontSize:'16px',fill:'#eee'});
      y+=24;
    }
    const btn=this.add.text(W/2,H-80,'[ Close ]',{fontSize:'20px',fill:'#fff'}).setOrigin(0.5).setInteractive();
    btn.on('pointerdown', ()=> this.scene.stop());
  }
}

class Achievements extends Phaser.Scene{
  constructor(){ super('Achievements'); }
  create(){
    const bg=this.add.rectangle(W/2,H/2,W-100,H-120,0x000000,0.75);
    this.add.text(W/2,80,'Achievements', {fontSize:'28px', fill:'#fff'}).setOrigin(0.5);
    let y=130;
    for(const a of [{key:'first_win',name:'First Pump'},{key:'lvl5',name:'Pumper V'},{key:'lvl10',name:'Pumper X'},{key:'boss_tower',name:'Merchant Down'},{key:'boss_void',name:'Dragon Slayer'},{key:'tokens_500',name:'Whale-ish'}]){
      const unlocked = !!GAME.achievements[a.key];
      this.add.text(120,y, `${unlocked?'✅':'⬜'} ${a.name}`, {fontSize:'18px', fill: unlocked?'#9f9':'#aaa'});
      y+=26;
    }
    const btn=this.add.text(W/2,H-80,'[ Close ]',{fontSize:'20px',fill:'#fff'}).setOrigin(0.5).setInteractive();
    btn.on('pointerdown', ()=> this.scene.stop());
  }
}

class Settings extends Phaser.Scene{
  constructor(){ super('Settings'); }
  create(){
    const bg=this.add.rectangle(W/2,H/2,W-100,H-120,0x000000,0.85);
    this.add.text(W/2,80,'Settings', {fontSize:'28px', fill:'#fff'}).setOrigin(0.5);
    const mkSlider=(x,y,label,val,cb)=>{
      this.add.text(x,y,label,{fontSize:'16px',fill:'#fff'});
      const bar=this.add.rectangle(x+140,y+10,200,8,0x333333).setOrigin(0,0.5).setInteractive();
      const fill=this.add.rectangle(x+140,y+10,200*val,8,0x66ccff).setOrigin(0,0.5);
      bar.on('pointerdown',(p)=>{ const r=Math.min(1,Math.max(0,(p.x-(x+140))/200)); fill.width=200*r; cb(r); });
    };
    mkSlider(140,140,'Music Volume', GAME.settings.music,(r)=>{ GAME.settings.music=r; });
    mkSlider(140,180,'SFX Volume', GAME.settings.sfx,(r)=>{ GAME.settings.sfx=r; });
    mkSlider(140,220,'Autoplay Speed', (GAME.settings.autoplaySpeed-0.5)/1.5,(r)=>{ GAME.settings.autoplaySpeed=0.5 + r*1.5; });
    const btn=this.add.text(W/2,H-80,'[ Close ]',{fontSize:'20px',fill:'#fff'}).setOrigin(0.5).setInteractive();
    btn.on('pointerdown', ()=> this.scene.stop());
  }
}

const game=new Phaser.Game({ type:Phaser.AUTO, width:W, height:H, parent:'gameContainer', pixelArt:true, backgroundColor:'#000',
  scene:[Boot,Title,Overworld,Cutscene,Dialogue,Battle,Codex,Inventory,Achievements,Settings] });

// Expose save/codex/inv/ach/settings to HTML buttons
window.saveSlot=(n)=>saveSlot(n);
window.loadSlot=(n)=>loadSlot(n);
