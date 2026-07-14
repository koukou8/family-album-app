
class Component extends DCLogic {
  constructor(props){
    super(props);
    this.state = { tab:'home', detailId:null, hakoTab:'memory', albumView:'grid', selDay:10, pushOn:true, reacts:{} };
    // 参加者: ふたり=アクセント / 自分=濃グレー / 相手=中グレー
    this.PC = {
      both:{color:'var(--accent,#d2553b)',label:'ふたり',lc:'var(--accent,#d2553b)'},
      me:{color:'#1a1a1a',label:'自分だけ',lc:'#1a1a1a'},
      partner:{color:'#b0b0b0',label:'相手だけ',lc:'#8a8a8a'}
    };
    this.events = [
      {id:1,title:'箱根温泉旅行',date:'6月14日〜15日',wd:'土',d:14,time:'1泊2日',participants:'both',phase:'past',tags:['温泉','旅行'],cost:42800,placeName:'天成園（箱根湯本）',placeUrl:'食べログで見る',planNote:'新宿からロマンスカーで。チェックイン15時、夕食は部屋食を予約済み。\n持ち物：充電器、常備薬、コンタクト。',memoryNote:'露天風呂が最高だった。夜の金目鯛の煮付けも美味しかったね。\nまた紅葉の季節に来たい。',photos:['a','b','c','d'],reactions:[{emoji:'♨️',by:'はなこ',comment:'また行きたいね'},{emoji:'😊',by:'たろう',comment:''}]},
      {id:2,title:'結婚2周年ディナー',date:'7月10日 19:00',wd:'金',d:10,time:'19:00',participants:'both',phase:'upcoming',tags:['記念日'],cost:null,placeName:'代官山 ASO チェレステ',placeUrl:'予約を確認',planNote:'19時に予約済み（窓際希望で伝えてある）。\nドレスコードあり。プレゼントは前日までに用意する。',memoryNote:'',photos:[],reactions:[],julyDay:10},
      {id:3,title:'名古屋へ帰省',date:'5月3日〜5日',wd:'土',d:3,time:'2泊3日',participants:'both',phase:'past',tags:['帰省'],cost:11500,placeName:'名古屋（実家）',placeUrl:'',planNote:'のぞみで名古屋へ。お土産は東京ばな奈と両親のワイン。',memoryNote:'おばあちゃんが元気そうでよかった。\n庭のバラが満開できれいだった。',photos:['a','b'],reactions:[{emoji:'🌹',by:'たろう',comment:''}]},
      {id:4,title:'歯科検診',date:'7月8日 18:30',wd:'水',d:8,time:'18:30',participants:'me',phase:'upcoming',tags:[],cost:null,placeName:'',placeUrl:'',planNote:'半年ごとの定期検診。',memoryNote:'',photos:[],reactions:[],julyDay:8},
      {id:5,title:'江ノ島デート',date:'2025年7月7日',wd:'月',d:7,time:'',participants:'both',phase:'past',tags:['デート','海'],cost:6800,placeName:'江ノ島',placeUrl:'Google Mapで見る',planNote:'',memoryNote:'しらす丼を食べて、灯台にのぼった。\n夕日がきれいで、ずっと海を眺めてた。',photos:['a','b'],reactions:[{emoji:'🌅',by:'はなこ',comment:'夕日きれいだったね'}]},
      {id:6,title:'武蔵家の家系ラーメン',date:'6月28日',wd:'土',d:28,time:'',participants:'both',phase:'past',tags:['ラーメン'],cost:2100,placeName:'武蔵家（吉祥寺）',placeUrl:'食べログで見る',planNote:'',memoryNote:'こってりで替え玉必須。並んだ甲斐あった。',photos:['a'],reactions:[{emoji:'🍜',by:'はなこ',comment:''},{emoji:'👍',by:'たろう',comment:''}]},
      {id:7,title:'美容院（カット）',date:'7月9日 14:00',wd:'木',d:9,time:'14:00',participants:'partner',phase:'upcoming',tags:[],cost:null,placeName:'',placeUrl:'',planNote:'',memoryNote:'',photos:[],reactions:[],julyDay:9},
      {id:8,title:'結婚記念日',date:'7月20日 · 毎年',wd:'月',d:20,time:'終日',participants:'both',phase:'upcoming',tags:['記念日'],cost:null,placeName:'',placeUrl:'',planNote:'毎年の記念日。今年はどこか特別な場所へ行きたい。',memoryNote:'',photos:[],reactions:[],julyDay:20},
      {id:9,title:'隅田川花火大会',date:'2025年8月',wd:'土',d:1,time:'',participants:'both',phase:'past',tags:['夏'],cost:3400,placeName:'隅田川',placeUrl:'',planNote:'',memoryNote:'浴衣で行った。人はすごかったけど花火は大迫力だった。',photos:['a','b'],reactions:[{emoji:'🎆',by:'たろう',comment:'来年も行こう'}]},
      {id:10,title:'秩父でいちご狩り',date:'2025年3月',wd:'日',d:1,time:'',participants:'both',phase:'past',tags:['おでかけ'],cost:5600,placeName:'秩父 観光農園',placeUrl:'',planNote:'',memoryNote:'食べ放題で元が取れた。あまおうが甘くて最高だった。',photos:['a'],reactions:[{emoji:'🍓',by:'はなこ',comment:''}]}
    ];
  }

  deco(e,i){ const p=this.PC[e.participants]; return Object.assign({},e,{pcolor:p.color,plabel:p.label,plabelColor:p.lc,divider:(i===0?'transparent':'#ececec'),open:()=>this.open(e.id)}); }

  open(id){ const e=this.events.find(x=>x.id===id); this.setState({detailId:id, hakoTab:(e && e.phase==='past')?'memory':'plan'}); }

  buildCells(){
    const first = new Date(2026,6,1).getDay();
    const acc='var(--accent,#d2553b)';
    const marks = {8:['#1a1a1a'],9:['#b0b0b0'],10:[acc],20:[acc]};
    const today=7, sel=this.state.selDay;
    const cells=[];
    for(let i=0;i<42;i++){
      const day=i-first+1;
      const inM = day>=1 && day<=31;
      const isT = inM && day===today;
      const isS = inM && day===sel;
      let ns='width:30px;height:30px;display:flex;align-items:center;justify-content:center;border-radius:50%;font-size:14px;';
      if(!inM) ns+='color:#d8d8d8;font-weight:400;';
      else if(isS) ns+='background:'+acc+';color:#fff;font-weight:900;';
      else if(isT) ns+='color:'+acc+';font-weight:900;border:1.5px solid '+acc+';';
      else ns+='color:#1a1a1a;font-weight:500;';
      cells.push({label:inM?String(day):'',dots:inM?(marks[day]||[]):[],numStyle:ns,pick:inM?(()=>this.setState({selDay:day})):(()=>{})});
    }
    return cells;
  }

  renderVals(){
    const s=this.state;
    const accentVar = this.props.accent || '#d2553b';
    const phBg = this.props.photoTone==='warm' ? '#ece7e0' : '#e9e9e9';
    const showAnn = this.props.showAnniversary!==false;
    const yen = n => n==null? '—' : n.toLocaleString('ja-JP');

    const week = [4,7,2,8].map((id,i)=>this.deco(this.events.find(e=>e.id===id),i));
    const recent = [1,3,6,5].map(id=>{const e=this.events.find(x=>x.id===id);return {title:e.title,date:e.date,open:()=>this.open(e.id)};});
    const annE = this.events.find(e=>e.id===5);
    const costTotal = yen(this.events.filter(e=>e.phase==='past'&&e.cost).reduce((a,e)=>a+e.cost,0));
    const memCount = this.events.filter(e=>e.phase==='past').length;

    let detail=null, detailReactions=[];
    const d=this.events.find(e=>e.id===s.detailId);
    if(d){
      const p=this.PC[d.participants];
      detail=Object.assign({},d,{pcolor:p.color,plabel:p.label,plabelColor:p.lc,costLabel: d.cost!=null? ('¥'+yen(d.cost)) : '未記録'});
      const base=(d.reactions||[]).map(r=>({emoji:r.emoji,comment:r.comment,by:r.by}));
      const extra=(s.reacts[d.id]||[]);
      detailReactions=base.concat(extra).map(r=>({emoji:r.emoji,comment:r.comment||'',hasComment:!!r.comment,initial:(r.by||'あ')[0],avbg: r.by==='たろう'?'#1a1a1a': r.by==='はなこ'?'#b0b0b0':'var(--accent,#d2553b)'}));
    }

    const cells=this.buildCells();
    const selEvents=this.events.filter(e=>e.julyDay===s.selDay).map((e,i)=>this.deco(e,i));
    const wdArr=['日','月','火','水','木','金','土'];
    const selWd=wdArr[new Date(2026,6,s.selDay).getDay()];
    const selLabel=`7月${s.selDay}日 (${selWd})`;

    const albumEvents=this.events.filter(e=>e.phase==='past');
    const albumItems=albumEvents.map(e=>({title:e.title,date:e.date,open:()=>this.open(e.id)}));
    const tagNames=['すべて','温泉','旅行','デート','ラーメン','帰省','夏'];
    const albumTags=tagNames.map((n,i)=>({name:n,pick:()=>{},bg:i===0?'#1a1a1a':'transparent',fg:i===0?'#fff':'#6b6b6b',bd:i===0?'#1a1a1a':'#e0e0e0'}));
    const pins=[{x:'28%',y:'34%'},{x:'68%',y:'58%'},{x:'46%',y:'72%'},{x:'78%',y:'30%'}].map((pp,i)=>{const e=albumEvents[i];return {x:pp.x,y:pp.y,title:e?e.title:'',open:e?(()=>this.open(e.id)):(()=>{})};});

    const allTags=['温泉','旅行','デート','ラーメン','帰省','夏','記念日','おでかけ'];
    const emojis=['❤️','😊','😆','👍','♨️','🍜','✨','🎉'].map(ch=>({ch,add:()=>this.addReact(ch)}));

    return {
      accentVar, phBg, showAnn,
      isHome:s.tab==='home', isCal:s.tab==='calendar', isWish:s.tab==='wishlist', isAlbum:s.tab==='album', isSet:s.tab==='settings',
      todayLabel:'2026年 7月7日 火曜日', greeting:'おかえりなさい',
      ann:{title:annE.title}, openAnn:()=>this.open(5),
      week, recent, memCount, costTotal, goCal:()=>this.setState({tab:'calendar'}),
      cells, selEvents, selLabel, selHas:selEvents.length>0, selEmpty:selEvents.length===0,
      wishes:[
        {name:'まぐろ問屋 三浦三崎港',note:'テレビで見た三崎港の海鮮丼。平日ランチが狙い目。',url:'食べログ',divider:'transparent'},
        {name:'星野リゾート 界 箱根',note:'記念日にゆっくり泊まりたい温泉宿。露天付き客室。',url:'公式サイト',divider:'#ececec'},
        {name:'boul’ange のカヌレ',note:'週末は行列らしい。朝イチで行きたい。',url:'Instagram',divider:'#ececec'}
      ],
      gridView:s.albumView==='grid', mapView:s.albumView==='map',
      setGrid:()=>this.setState({albumView:'grid'}), setMap:()=>this.setState({albumView:'map'}),
      gridBg:s.albumView==='grid'?'#1a1a1a':'transparent', gridFg:s.albumView==='grid'?'#fff':'#9a9a9a',
      mapBg:s.albumView==='map'?'#1a1a1a':'transparent', mapFg:s.albumView==='map'?'#fff':'#9a9a9a',
      albumItems, albumTags, pins, allTags,
      pushOn:s.pushOn, togglePush:()=>this.setState({pushOn:!s.pushOn}),
      pushTrack:s.pushOn?'var(--accent,#d2553b)':'#d6d6d6', pushKnob:s.pushOn?'23px':'3px',
      tHome:()=>this.setState({tab:'home'}), tCal:()=>this.setState({tab:'calendar'}), tWish:()=>this.setState({tab:'wishlist'}), tAlbum:()=>this.setState({tab:'album'}), tSet:()=>this.setState({tab:'settings'}),
      cHome:s.tab==='home'?'var(--accent,#d2553b)':'#b0b0b0', cCal:s.tab==='calendar'?'var(--accent,#d2553b)':'#b0b0b0', cWish:s.tab==='wishlist'?'var(--accent,#d2553b)':'#b0b0b0', cAlbum:s.tab==='album'?'var(--accent,#d2553b)':'#b0b0b0', cSet:s.tab==='settings'?'var(--accent,#d2553b)':'#b0b0b0',
      showFab: !s.detailId && (s.tab==='home'||s.tab==='calendar'),
      detailOpen:!!detail, detail, detailReactions, emojis,
      close:()=>this.setState({detailId:null}),
      showPlan:s.hakoTab==='plan', showMemory:s.hakoTab==='memory',
      toPlan:()=>this.setState({hakoTab:'plan'}), toMemory:()=>this.setState({hakoTab:'memory'}),
      planFg:s.hakoTab==='plan'?'#1a1a1a':'#b0b0b0', planBar:s.hakoTab==='plan'?'#1a1a1a':'transparent',
      memFg:s.hakoTab==='memory'?'#1a1a1a':'#b0b0b0', memBar:s.hakoTab==='memory'?'#1a1a1a':'transparent'
    };
  }

  addReact(ch){
    const id=this.state.detailId;
    this.setState(st=>({reacts:Object.assign({},st.reacts,{[id]:[...(st.reacts[id]||[]),{emoji:ch,by:'あなた',comment:''}]})}));
  }
}
