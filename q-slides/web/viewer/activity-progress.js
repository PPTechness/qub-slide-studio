// Only a known teaching activity can exchange progress with its slide.
function connectActivityProgress(frame, settingsForSlide, report) {
  const key = 'qSlides.activityProgress.v1';
  let identity='', kind='', token='', port, latest, pending=false, writing=false;
  function write(){
    const settings=settingsForSlide();
    if(!settings || !pending || writing)return;
    const value=latest, previous=settings.get(key);
    pending=false; writing=true;
    function finish(ok){
      writing=false;
      if(!ok){
        if(previous==null)settings.remove(key);else settings.set(key,previous);
        pending=true;report('PowerPoint could not save progress. Try another activity action in an editable presentation.');return;
      }
      if(pending)write();else report('Progress updated. Save your PowerPoint file to keep it.', true);
    }
    try{settings.set(key,value);settings.saveAsync(r=>finish(r.status===Office.AsyncResultStatus.Succeeded));}
    catch{finish(false);}
  }
  function setup(id,activity){
    if(id!==identity || !frame.isConnected){port?.close();port=null;token=crypto.randomUUID();identity=id;kind=activity;}
    return token;
  }
  window.addEventListener('message',e=>{
    if(!kind || e.source!==frame.contentWindow || e.data?.type!=='qslides-progress-ready' ||
      e.data.kind!==kind || e.data.token!==token)return;
    port?.close();
    const channel=new MessageChannel();port=channel.port1;
    port.onmessage=({data})=>{
      if(data?.type!=='save' || !data.state || typeof data.state!=='object')return;
      let size;try{size=JSON.stringify(data.state).length;}catch{return;}
      if(size>65536)return;
      latest={id:identity,state:data.state};pending=true;write();
    };
    e.source.postMessage({type:'qslides-progress-connect',kind},'*',[channel.port2]);
    const saved=(pending||writing)?latest:settingsForSlide()?.get(key);
    port.postMessage({type:'restore',state:saved?.id===identity?saved.state:null});
  });
  return {setup,reset(){port?.postMessage({type:'reset'});}};
}
