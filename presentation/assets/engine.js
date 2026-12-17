/* Moteur de calcul partagé – port complet de finance/calc.py */
(function(){
var ADOPT={TEMPS:1,DUREE:1,NONMON:1};
function sum(a){var s=0;for(var i=0;i<a.length;i++)s+=a[i];return s}
function compute(m,ov){var p={},k0,y,Y=5;for(k0 in m.parameters)p[k0]=m.parameters[k0].value;if(ov)for(k0 in ov)if(ov[k0]!=null&&k0!=="weights")p[k0]=ov[k0];
 if(typeof p.CHF_JOUR==="string")p.CHF_JOUR=p.PAIEMENTS/p.JOURS_IJ;
 var ramp=m.ramp_profile.values,C=m.costs,sc=m.scoring,DF=[];for(y=1;y<=Y;y++)DF.push(1/Math.pow(1+p.TAUX_ACT,y));
 var costf=p.MULT_COUT*(1+p.UPLIFT)*(1-p.MODE_CTRL),scen=[],rows={};
 for(var s=0;s<3;s++){var k=m.scenarios.cost_index[s]-1,t={ben:[0,0,0,0,0],cost_uc:[0,0,0,0,0],cap_gross:0,cap_net:0,fin:0,ss:0,hours_net:0,fte:0,hours_emp:0,onetime:0,run:0,inf:0,pv:{TEMPS:0,COUTS:0,NONMON:0,DUREE:0,INDUS:0,inf_auto:0,inf:0}};
  m.use_cases.forEach(function(u){var mt=u.method,A=u.adoption[s]*(ADOPT[mt]?p.MULT_ADOPT:1);
   var X=u.x[s]*(mt==="TEMPS"||mt==="NONMON"?p.MULT_MIN:1)*(mt==="DUREE"?p.MULT_JOURS:1)*(mt==="INDUS"?p.MULT_INDUS:1);
   var base=u.volume*u.acts_per_unit*u.eligible_share*A*X;
   var hours=mt==="TEMPS"?base/60:(mt==="COUTS"?base/p.TAUX_H:0),hemp=mt==="NONMON"?base/60:0;
   var capg=mt==="TEMPS"?hours*p.TAUX_H:(mt==="COUTS"?base:(mt==="NONMON"?hemp*p.TAUX_H_EMP*p.VALO_EMP:0));
   var capn=capg*p.REAL_CAP,hn=hours*p.REAL_CAP,fte=hn/p.H_EPT;
   var fin=(mt==="DUREE"?base*p.CHF_JOUR:(mt==="INDUS"?base:0))*p.REAL_FIN,ss=capn+fin;
   var auto=u.ai_tx_override==null,tx=auto?(ADOPT[mt]?u.volume*u.acts_per_unit*u.eligible_share*A*u.ai_tx_per_unit:0):u.ai_tx_override,w=u.wave,rmp=[];
   for(y=1;y<=Y;y++)rmp.push(p.MODE_CTRL==1?1:(y>=w?ramp[y-w]:0));
   var f1=u.scores.F1.score,th=C.tier_thresholds,tier=f1>=th.t1_min_F1?1:(f1>=th.t2_min_F1?2:3),build=C.tier_build[String(tier)][k];
   var onetime=(build+build*C.change_pct[k]+C.risk_addon[u.risk][k])*costf,run=build*C.run_pct[k]*costf,inf=tx*C.inference_chf_per_tx[k]*p.MULT_INF*costf;
   var ben=rmp.map(function(r){return ss*r}),cost=[];for(y=1;y<=Y;y++)cost.push((y===w?onetime:0)+(y>=w?run:0)+inf*rmp[y-1]);
   var rdf=0,pvb=0,pvc=0;for(y=0;y<Y;y++){rdf+=rmp[y]*DF[y];pvb+=ben[y]*DF[y];pvc+=cost[y]*DF[y]}
   rows[u.id+"|"+s]={A:A,X:X,base:base,hours:hours,hemp:hemp,capg:capg,capn:capn,hn:hn,fte:fte,fin:fin,ss:ss,tx:tx,ramp:rmp,ben:ben,cost:cost,onetime:onetime,run:run,inf:inf,tier:tier,pv_ben:pvb,pv_cost:pvc,npv:pvb-pvc,roi:sum(cost)>0?(sum(ben)-sum(cost))/sum(cost):null};
   for(y=0;y<Y;y++){t.ben[y]+=ben[y];t.cost_uc[y]+=cost[y]}
   t.cap_gross+=capg;t.cap_net+=capn;t.fin+=fin;t.ss+=ss;t.hours_net+=hn;t.fte+=fte;t.hours_emp+=hemp;t.onetime+=onetime;t.run+=run;t.inf+=inf;
   t.pv[mt]+=(mt==="TEMPS"||mt==="COUTS"||mt==="NONMON"?capn:fin)*rdf;t.pv.inf+=inf*rdf;if(auto&&ADOPT[mt])t.pv.inf_auto+=inf*rdf});
  var prog=[];for(y=1;y<=Y;y++)prog.push((y===1?C.platform_onetime[k]:0)*costf+C.governance_annual[k]*costf);
  var cost=t.cost_uc.map(function(a,i){return a+prog[i]}),cf=t.ben.map(function(b,i){return b-cost[i]}),cum=[],c0=0;cf.forEach(function(x){c0+=x;cum.push(c0)});
  var pb=null;for(y=0;y<Y;y++){if(cum[y]>=0){pb=y===0?(t.ben[0]>0?cost[0]/t.ben[0]:0):y+(-cum[y-1])/cf[y];break}}
  var pvb=0,pvc=0;for(y=0;y<Y;y++){pvb+=t.ben[y]*DF[y];pvc+=cost[y]*DF[y]}
  t.prog=prog;t.cost=cost;t.cf=cf;t.cum=cum;t.npv=pvb-pvc;t.pv_ben=pvb;t.pv_cost=pvc;t.bcr=pvc>0?pvb/pvc:null;t.roi=sum(cost)>0?(sum(t.ben)-sum(cost))/sum(cost):null;
  t.payback=pb;t.cost5=sum(cost);t.net5=sum(cf);t.recurring_ss=t.run+t.inf+C.governance_annual[k]*costf;t.onetime_all=t.onetime+C.platform_onetime[k]*costf;
  t.net_ss=t.ss-t.recurring_ss;t.budget_ss=t.cap_net*p.PART_BUDGET+t.fin;t.share_envelope=t.cost5/p.ENVELOPPE;scen.push(t)}
 var groups={},procs={},proc_fte={};(m.processes||[]).forEach(function(pp){procs[pp.id]=[0,0,0];proc_fte[pp.id]=0});
 m.use_cases.forEach(function(u){var g=groups[u.group]||(groups[u.group]={ss:[0,0,0],fte:[0,0,0]}),n=u.process_ids.length;
  for(var s=0;s<3;s++){var r=rows[u.id+"|"+s];g.ss[s]+=r.ss;g.fte[s]+=r.fte;u.process_ids.forEach(function(pid){(procs[pid]||(procs[pid]=[0,0,0]))[s]+=r.ss/n})}
  u.process_ids.forEach(function(pid){proc_fte[pid]=(proc_fte[pid]||0)+rows[u.id+"|1"].fte/n})});
 var mid=scen[1],pv=mid.pv,base=mid.npv,tor=[];
 function lin(key,val,comp){var b=p[key];return b?base+(val/b-1)*comp:base}
 [["MULT_ADOPT",pv.TEMPS+pv.NONMON+pv.DUREE-pv.inf_auto],["MULT_MIN",pv.TEMPS+pv.NONMON],["TAUX_H",pv.TEMPS],["REAL_CAP",pv.TEMPS+pv.COUTS+pv.NONMON],["MULT_JOURS",pv.DUREE],["MULT_INDUS",pv.INDUS],["REAL_FIN",pv.DUREE+pv.INDUS],["MULT_COUT",-mid.pv_cost],["MULT_INF",-pv.inf],["UPLIFT",null],["TAUX_ACT",null]].forEach(function(d){
  var key=d[0],tr=m.parameters[key].tornado;if(!tr)return;var lo=tr[0],hi=tr[1],vlo,vhi;
  if(key==="TAUX_ACT"){var f=function(r){var s=0;mid.cf.forEach(function(x,y){s+=x/Math.pow(1+r,y+1)});return s};vlo=f(lo);vhi=f(hi)}
  else if(key==="UPLIFT"){var g=function(u_){return base-((1+u_)/(1+p.UPLIFT)-1)*mid.pv_cost};vlo=g(lo);vhi=g(hi)}
  else{vlo=lin(key,lo,d[1]);vhi=lin(key,hi,d[1])}
  tor.push({key:key,low:lo,high:hi,npv_low:vlo,npv_high:vhi,swing:Math.abs(vhi-vlo)})});
 tor.sort(function(a,b){return b.swing-a.swing});
 var W=(ov&&ov.weights)||{},wI={},wF={};m.axes.impact.forEach(function(a){wI[a.id]=W[a.id]!=null?W[a.id]:a.weight});m.axes.feasibility.forEach(function(a){wF[a.id]=W[a.id]!=null?W[a.id]:a.weight});
 var thr=sc.i1_thresholds_chf,res=[],sI=sum(Object.keys(wI).map(function(k){return wI[k]}))||1,sF=sum(Object.keys(wF).map(function(k){return wF[k]}))||1;
 var tI=(ov&&ov.thrI!=null)?ov.thrI:sc.threshold_impact,tF=(ov&&ov.thrF!=null)?ov.thrF:sc.threshold_feasibility;
 m.use_cases.forEach(function(u){var v=rows[u.id+"|"+(sc.i1_scenario-1)].ss*(sc.apply_confidence_to_i1?sc.confidence_factor[u.confidence]:1);
  var i1=1+thr.filter(function(t){return v>=t}).length,s_={};for(var k in u.scores)s_[k]=u.scores[k].score;s_.I1=i1;
  var imp=0,fea=0;for(k in wI)imp+=wI[k]*s_[k];for(k in wF)fea+=wF[k]*s_[k];imp/=sI;fea/=sF;
  var pen=sc.risk_penalty[u.risk]||0,fadj=Math.max(1,fea-pen),comp=sc.alpha*imp+(1-sc.alpha)*fadj,hi_i=imp>=tI,hi_f=fadj>=tF;
  res.push({id:u.id,name:u.name,group:u.group,I1:i1,s:s_,impact:imp,feas:fea,feas_adj:fadj,penalty:pen,composite:comp,quadrant:hi_i&&hi_f?"q_qw":(hi_i?"q_sb":(hi_f?"q_fi":"q_dp")),gain_mid:rows[u.id+"|1"].ss})});
 res.map(function(r,i){return i}).sort(function(a,b){return res[b].composite-res[a].composite||a-b}).forEach(function(i,r){res[i].rank=r+1});
 return{params:p,rows:rows,scen:scen,groups:groups,procs:procs,proc_fte:proc_fte,tornado:tor,scores:res}}
var JR=window.JR=window.JR||{};JR.compute=compute;
JR.subset=function(m,ids){var o={};ids.forEach(function(i){o[i]=1});return Object.assign({},m,{use_cases:m.use_cases.filter(function(u){return o[u.id]})})};
})();
