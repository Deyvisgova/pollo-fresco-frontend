import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {createServer} from 'node:net';
import {fileURLToPath} from 'node:url';
const projectRoot=dirname(dirname(fileURLToPath(import.meta.url)));
const requestedOrigin=process.env.DELIVERY_MODAL_TEST_ORIGIN;
const reservePort=()=>new Promise(resolve=>{const probe=createServer();probe.listen(0,'127.0.0.1',()=>{const available=probe.address().port;probe.close(()=>resolve(available));});});
const serverPort=requestedOrigin?null:Number(process.env.DELIVERY_MODAL_TEST_PORT)||await reservePort();
const origin=requestedOrigin||'http://127.0.0.1:'+serverPort,port=9334,profile=mkdtempSync(join(tmpdir(),'pollo-fresco-delivery-modal-'));
const server=requestedOrigin?null:spawn(process.execPath,[join(projectRoot,'node_modules','@angular','cli','bin','ng.js'),'serve','--host','127.0.0.1','--port',String(serverPort)],{cwd:projectRoot,stdio:'ignore',windowsHide:true});
const chrome=spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port='+port,'--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
 let socket,nextId=0;const pending=new Map(),consoleErrors=[],interceptedWrites=[],frontisAuthorization=[],checks=[];const assert=(ok,msg)=>{if(!ok)throw Error(msg);checks.push(msg);},pause=ms=>delay(ms);
 const pedido={
   pedido_id:901,estado_id:1,tipo_pedido:'DELIVERY',mesa:null,fecha_hora_creacion:'2026-12-05T09:30:00',
   motivo_cancelacion:null,latitud:null,longitud:null,foto_frontis_url:'/api/frontis/frontis-prueba.webp',
   total:43.5,monto_pagado:0,saldo_pendiente:43.5,
   cliente:{cliente_id:12,nombres:'María',apellidos:'García',celular:'999111222',direccion:'Jr. Principal 123',direccion_fiscal:'',referencias:'Frente al parque',latitud:null,longitud:null,foto_frontis_url:null},
   detalles:[
     {pedido_detalle_id:101,cantidad:'2.00',unidad:'KG',descripcion:'Pollo fresco',precio_unitario:19.25,subtotal:38.5},
     {pedido_detalle_id:102,cantidad:'1.00',unidad:'KG',descripcion:'Mollejitas',precio_unitario:5,subtotal:5},
   ],
   pagos:[],
 };
 const pedidoEntregado={...pedido,pedido_id:902,estado_id:2,cliente:{...pedido.cliente,cliente_id:13,nombres:'Entrega'}};
 const pedidoNoEntregado={...pedido,pedido_id:903,estado_id:5,motivo_cancelacion:'Cliente ausente',cliente:{...pedido.cliente,cliente_id:14,nombres:'Incidencia'}};
try{
 if(server){let ready=false;for(let i=0;i<240;i++){if(server.exitCode!==null)throw Error('Angular dev server terminó antes de iniciar');try{const response=await fetch(origin);if(response.ok){ready=true;break;}}catch{}await pause(500);}if(!ready)throw Error('Timeout esperando el servidor Angular en '+origin);}
 let version;for(let i=0;i<80;i++){try{version=await fetch('http://127.0.0.1:'+port+'/json/version').then(r=>r.json());break;}catch{await pause(250);}}
 assert(!!version,'Chrome headless inició');const target=(await fetch('http://127.0.0.1:'+port+'/json').then(r=>r.json())).find(x=>x.type==='page');assert(!!target?.webSocketDebuggerUrl,'Chrome abrió pestaña');
 socket=new WebSocket(target.webSocketDebuggerUrl);await new Promise((res,rej)=>{socket.addEventListener('open',res,{once:true});socket.addEventListener('error',rej,{once:true});});
 const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++nextId;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
 socket.addEventListener('message',ev=>{const d=JSON.parse(ev.data);if(d.method==='Runtime.consoleAPICalled'&&d.params.type==='error')consoleErrors.push(d.params.args.map(x=>x.value||x.description||'').join(' '));if(d.method==='Runtime.exceptionThrown')consoleErrors.push(d.params.exceptionDetails.text);if(d.method==='Log.entryAdded'&&d.params.entry.level==='error')consoleErrors.push(d.params.entry.text);if(d.method==='Fetch.requestPaused'){const u=new URL(d.params.request.url);if(d.params.request.method!=='GET'){interceptedWrites.push({method:d.params.request.method,url:u.pathname});send('Runtime.evaluate',{expression:'window.__deliveryModalWriteObserved=true'}).catch(()=>{});}let body='[]',contentType='application/json; charset=utf-8';if(u.pathname.endsWith('/configuracion/empresa'))body=JSON.stringify({nombre_empresa:'Pollo Fresco',logo_url:null});else if(u.pathname.startsWith('/api/frontis/')){frontisAuthorization.push(d.params.request.headers.Authorization||d.params.request.headers.authorization||'');body='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nS8AAAAASUVORK5CYII=';contentType='image/png';}else if(u.pathname.endsWith('/gestion')&&d.params.request.method==='PATCH')body=JSON.stringify(pedido);else if(u.pathname==='/api/pedidos-delivery'&&u.searchParams.get('rol')==='delivery')body=JSON.stringify([pedido,pedidoEntregado,pedidoNoEntregado]);send('Fetch.fulfillRequest',{requestId:d.params.requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:contentType}],body:contentType==='image/png'?body:Buffer.from(body).toString('base64')}).catch(e=>consoleErrors.push(e.message));}if(d.id&&pending.has(d.id)){const p=pending.get(d.id);pending.delete(d.id);d.error?p.reject(Error(d.error.message)):p.resolve(d.result);}});
 const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result?.value;},waitFor=async expression=>{for(let i=0;i<80;i++){if(await evaluate(expression))return;await pause(250);}throw Error('Timeout: '+expression);};
 await send('Runtime.enable');await send('Log.enable');await send('Fetch.enable',{patterns:[{urlPattern:origin+'/api/*',requestStage:'Request'}]});await send('Page.addScriptToEvaluateOnNewDocument',{source:'sessionStorage.setItem("usuario_actual",JSON.stringify({id:1,name:"Repartidor prueba",email:"delivery@example.test",role:"delivery"}));sessionStorage.setItem("token_api","e2e-token");sessionStorage.setItem("token_expira_en",String(Date.now()+3600000));'});await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:1440,height:950,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url:origin+'/privado/pedidos'});
 await waitFor('!!document.querySelector(".contenido-delivery .delivery-card")');assert(await evaluate('document.querySelector(".delivery-resumen__item--pendiente")?.classList.contains("activo")&&document.querySelectorAll(".delivery-bloque").length===1'),'Pendientes es el filtro inicial y muestra una sola categoría');await evaluate('document.querySelector(".delivery-resumen__item--entregado").click()');await waitFor('document.querySelector(".delivery-resumen__item--entregado")?.classList.contains("activo")');assert(await evaluate('document.querySelector(".delivery-bloque--completado")!==null&&document.querySelector(".delivery-bloque--incidencia")===null'),'Entregados muestra solo pedidos completados');await evaluate('document.querySelector(".delivery-resumen__item--incidencia").click()');await waitFor('document.querySelector(".delivery-resumen__item--incidencia")?.classList.contains("activo")');assert(await evaluate('document.querySelector(".delivery-bloque--incidencia")!==null&&document.querySelector(".delivery-bloque--completado")===null'),'No entregados muestra solo incidencias');await evaluate('document.querySelector(".delivery-resumen__item--pendiente").click()');await waitFor('document.querySelector(".delivery-resumen__item--pendiente")?.classList.contains("activo")');assert(await evaluate('document.querySelector(".panel")?.dataset.tema==="claro"'),'Pedidos abre en claro');await evaluate('document.querySelector(".panel__tema-futuro").click()');await waitFor('document.querySelector(".panel")?.dataset.tema==="oscuro"');await pause(250);assert(await evaluate('document.body.classList.contains("tema-privado-oscuro")'),'El tema oscuro queda sincronizado en body');await evaluate('document.querySelector(`[aria-label="Ver foto del frontis"]`).click()');await waitFor('!!document.querySelector(".modal-contenido--foto-frontis img[src^=blob]")');assert(frontisAuthorization.includes('Bearer e2e-token'),'La foto privada se solicita con token Bearer');await evaluate('document.querySelector(".modal-contenido--foto-frontis .boton--secundario").click()');
 await evaluate('document.querySelector(".delivery-buscador input").focus()');await pause(250);const searchDark=await evaluate(`(()=>{const i=document.querySelector('.delivery-buscador input'),s=getComputedStyle(i),c=getComputedStyle(i.parentElement);return{active:document.activeElement===i,outline:s.outlineStyle,width:s.outlineWidth,border:s.borderWidth,shadow:s.boxShadow,appearance:s.appearance,background:s.backgroundColor,containerShadow:c.boxShadow,containerBorder:c.borderColor};})()`);assert(searchDark.active&&searchDark.outline==='none'&&searchDark.width==='0px'&&searchDark.border==='0px'&&searchDark.shadow==='none'&&searchDark.appearance==='none'&&searchDark.background==='rgba(0, 0, 0, 0)'&&searchDark.containerShadow!=='none'&&searchDark.containerBorder==='rgb(117, 178, 255)','Foco oscuro solo en el contenedor de búsqueda: '+JSON.stringify(searchDark));
 assert(await evaluate('document.querySelectorAll(".delivery-card__acciones--estado .delivery-accion").length===1&&document.querySelector(".delivery-accion--gestionar")?.textContent.includes("Gestionar entrega")'),'La tarjeta pendiente muestra una sola acción Gestionar entrega');await evaluate('document.querySelector(".delivery-accion--gestionar").click()');await waitFor('!!document.querySelector(".modal-contenido--gestion[role=dialog]")');assert(true,'Gestionar entrega abrió el modal completo');
 const desktop=await evaluate(`(()=>{const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom};};return{modal:rect('.modal-contenido--gestion'),follow:rect('.bloque--estado'),payment:rect('.bloque--pago'),summary:rect('.gestion-layout__detalle'),save:rect('.gestion-pago__guardar')};})()`);
 assert(desktop.summary.width>=desktop.modal.width*.34,'Resumen tiene al menos 34% del ancho del modal en escritorio: '+JSON.stringify(desktop));
 assert(desktop.follow.width<=desktop.summary.width*1.2,'Seguimiento queda compacto frente al resumen: '+JSON.stringify(desktop));
 assert(desktop.payment.height<=185,'Cobranza conserva altura compacta: '+JSON.stringify(desktop));
 assert(desktop.save.x>=desktop.payment.x&&desktop.save.right<=desktop.payment.right+1&&desktop.save.bottom<=desktop.payment.bottom+1,'Botón principal queda alineado dentro de Cobranza: '+JSON.stringify(desktop));
 const beforeWrites=interceptedWrites.length;await evaluate(`document.querySelector('.gestion-pago__guardar').click()`);
 await waitFor('window.__deliveryModalWriteObserved===true');
 assert(interceptedWrites.length>beforeWrites&&interceptedWrites.some(x=>x.url.endsWith('/gestion')),'Botón principal ejecuta el flujo contra API interceptada sin escribir datos reales: '+JSON.stringify(interceptedWrites));
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await pause(350);
 const mobile=await evaluate(`(()=>{const rect=s=>{const e=document.querySelector(s),r=e.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom};};return{viewport:innerWidth,layout:getComputedStyle(document.querySelector('.gestion-layout')).gridTemplateColumns,follow:rect('.bloque--estado'),payment:rect('.bloque--pago'),summary:rect('.gestion-layout__detalle'),save:rect('.gestion-pago__guardar'),evidence:rect('.bloque--domicilio'),pagePanel:rect('.delivery-panel'),pageSearch:rect('.delivery-buscador'),pageSummary:rect('.delivery-resumen'),pageSwitch:rect('.delivery-cobros-acceso'),pageRoute:rect('.delivery-ruta-toolbar')};})()`);
 assert(mobile.viewport===390&&mobile.follow.y>=mobile.summary.bottom-1&&mobile.payment.y>=mobile.follow.bottom-1&&mobile.evidence.y>=mobile.payment.bottom-1,'Modal apila las secciones en móvil: '+JSON.stringify(mobile));
 assert([mobile.pageSearch,mobile.pageSummary,mobile.pageSwitch,mobile.pageRoute].every(r=>r.x>=mobile.pagePanel.x-1&&r.right<=mobile.pagePanel.right+1),'Delivery no desborda el panel móvil: '+JSON.stringify(mobile));
 assert(mobile.save.width>=mobile.payment.width*.75&&mobile.save.height>=40,'Botón principal es cómodo en móvil: '+JSON.stringify(mobile));
 const dark=await evaluate(`(()=>{const get=s=>{const e=document.querySelector(s);return e&&getComputedStyle(e).backgroundColor;},fields=[...document.querySelectorAll('.modal-contenido--gestion input:not(:disabled),.modal-contenido--gestion select:not(:disabled)')].map(e=>[getComputedStyle(e).backgroundColor,getComputedStyle(e).color]),disabled=[...document.querySelectorAll('.modal-contenido--gestion input:disabled,.modal-contenido--gestion select:disabled')].map(e=>[getComputedStyle(e).backgroundColor,getComputedStyle(e).color]),blocks=['.bloque','.bloque--pago','.gestion-layout__detalle','.bloque--domicilio'].map(get),whites=[...document.querySelectorAll('.modal-contenido--gestion *')].filter(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect(),m=s.backgroundColor.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?/);return s.display!=='none'&&s.visibility!=='hidden'&&r.width>2&&r.height>2&&m&&Number(m[4]??1)>=.8&&Number(m[1])>225&&Number(m[2])>225&&Number(m[3])>225;});return{modal:get('.modal-contenido--gestion'),blocks,fields,disabled,whites:whites.length};})()`);
 assert(dark.modal==='rgb(28, 43, 59)','Modal usa surface oscuro: '+JSON.stringify(dark));assert(dark.blocks.length===4&&dark.blocks.every(x=>x&&x!=='rgb(255, 255, 255)'),'Paneles no quedan blancos: '+JSON.stringify(dark));assert(dark.fields.length>=4&&dark.fields.every(x=>x[0]!=='rgb(255, 255, 255)'&&x[1]!=='rgb(0, 0, 0)'),'Controles activos conservan contraste oscuro: '+JSON.stringify(dark));assert(dark.disabled.every(x=>x[0]!=='rgb(255, 255, 255)'&&x[1]==='rgb(190, 207, 225)'),'Control deshabilitado conserva contraste oscuro: '+JSON.stringify(dark.disabled));assert(dark.whites===0,'No hay superficies blancas: '+JSON.stringify(dark));
 await evaluate('document.querySelector(".panel__tema-futuro").click()');await waitFor('document.querySelector(".panel")?.dataset.tema==="claro"');await pause(250);await evaluate('document.querySelector(".delivery-buscador input").focus()');await pause(250);const searchLight=await evaluate(`(()=>{const i=document.querySelector('.delivery-buscador input'),s=getComputedStyle(i),c=getComputedStyle(i.parentElement);return{active:document.activeElement===i,outline:s.outlineStyle,width:s.outlineWidth,border:s.borderWidth,shadow:s.boxShadow,appearance:s.appearance,background:s.backgroundColor,containerShadow:c.boxShadow,containerBorder:c.borderColor};})()`);assert(searchLight.active&&searchLight.outline==='none'&&searchLight.width==='0px'&&searchLight.border==='0px'&&searchLight.shadow==='none'&&searchLight.appearance==='none'&&searchLight.background==='rgba(0, 0, 0, 0)'&&searchLight.containerShadow!=='none'&&searchLight.containerBorder==='rgb(37, 99, 235)','Foco claro solo en el contenedor de búsqueda: '+JSON.stringify(searchLight));const light=await evaluate(`({modal:getComputedStyle(document.querySelector('.modal-contenido--gestion')).backgroundColor,block:getComputedStyle(document.querySelector('.bloque')).backgroundColor,field:getComputedStyle(document.querySelector('.modal-contenido--gestion input')).backgroundColor})`);assert(light.modal==='rgb(245, 247, 251)'&&light.block==='rgb(255, 255, 255)'&&light.field==='rgb(255, 255, 255)','Modo claro conserva las superficies: '+JSON.stringify(light));

 const elegirEstado=etiqueta=>evaluate(`(()=>{
   const estados=document.querySelector('.bloque--estado select');
   estados.value=[...estados.options].find(o=>o.textContent.trim()===${JSON.stringify(etiqueta)}).value;
   estados.dispatchEvent(new Event('change',{bubbles:true}));
 })()`);
 await elegirEstado('ENTREGA PARCIAL');
 await waitFor("document.querySelectorAll('.gestion-layout__detalle .entrega-parcial-linea').length===2");
 assert(await evaluate(`(()=>{
   const resumen=document.querySelector('.gestion-layout__detalle');
   const estado=document.querySelector('.bloque--estado');
   const pago=document.querySelector('.bloque--pago');
   return estado.querySelectorAll('.entrega-parcial-linea__cantidad').length===0
     && resumen.querySelectorAll('input[type=checkbox]').length===2
     && resumen.querySelectorAll('input[type=number]:disabled').length===2
     && estado.getBoundingClientRect().bottom<=resumen.getBoundingClientRect().top
     && resumen.getBoundingClientRect().bottom<=pago.getBoundingClientRect().top
     && resumen.scrollWidth<=resumen.clientWidth;
 })()`),'Los checks y kilos están en el resumen, entre Estado y Cobranza en móvil');
 await evaluate("document.querySelector('.entrega-parcial-linea__check input').click()");
 const campoCantidad="document.querySelector('.entrega-parcial-linea__cantidad')";
 await evaluate(`${campoCantidad}.select()`);
 await send('Input.insertText',{text:'3'});
 await waitFor(`${campoCantidad}.value==='2'`);
 await evaluate(`${campoCantidad}.select()`);
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8});
 await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8});
 await waitFor(`${campoCantidad}.value==='' && !${campoCantidad}.disabled`);
 for(const entrada of ['0','.','7','5']){
   await send('Input.insertText',{text:entrada});
   await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
 }
 const totalParcial="document.querySelector('.gestion-layout__detalle .detalle-pedido__total strong').textContent.trim()";
 await waitFor(`${campoCantidad}.valueAsNumber===0.75 &&
   document.querySelectorAll('.entrega-parcial-linea__subtotal').length===1 &&
   document.querySelector('.entrega-parcial-linea__subtotal').textContent.trim()==='S/ 14.44' &&
   ${totalParcial}==='S/ 14.44'`);
 assert(true,'Editar 0.75 kg en el resumen actualiza el subtotal y el total');
 await evaluate(`${campoCantidad}.select()`);
 await send('Input.insertText',{text:'20.5'});
 await waitFor(`${campoCantidad}.value==='2' && ${totalParcial}==='S/ 38.50'`);
 assert(true,'El campo del resumen conserva el máximo de 2 kg');
 await evaluate("document.querySelector('.entrega-parcial-linea__check input').click()");
 await waitFor(`${campoCantidad}.disabled && ${totalParcial}==='S/ 0.00'`);
 assert(true,'Al desmarcar el producto, deja de sumar y sigue disponible para seleccionarlo');

 assert(consoleErrors.length===0,'Sin errores de consola: '+JSON.stringify(consoleErrors));
 console.log(JSON.stringify({passed:checks.length,checks},null,2));
}catch(e){console.error(JSON.stringify({failed:e.message,checks,consoleErrors},null,2));process.exitCode=1;}
finally{try{socket?.close();}catch{}if(chrome.exitCode===null){chrome.kill();await new Promise(r=>chrome.once('exit',r));}if(server&&server.exitCode===null){server.kill('SIGTERM');await new Promise(resolve=>{if(server.exitCode!==null)return resolve();const timeout=setTimeout(resolve,5000);server.once('exit',()=>{clearTimeout(timeout);resolve();});});}if(profile.startsWith(tmpdir()))for(let i=0;i<8;i++){try{rmSync(profile,{recursive:true,force:true});break;}catch{await pause(250);}}}
