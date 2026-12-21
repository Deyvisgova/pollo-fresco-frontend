import { PaginacionListaComponent } from '../../../compartido/paginacion-lista/paginacion-lista';
import { CommonModule } from '@angular/common';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconoLucideComponent } from '../../../compartido/icono-lucide/icono-lucide';
import { FechaCalendarioComponent } from '../../../compartido/fecha-calendario/fecha-calendario';
import { SelectBonitoDirective } from '../../../compartido/directivas/select-bonito.directive';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ConfiguracionEmpresa, ConfiguracionEmpresaServicio } from '../../../servicios/configuracion-empresa.servicio';
import { ConfirmacionServicio } from '../../../servicios/confirmacion.servicio';
import { CmsCatalogoProducto, CmsEstado, CmsMultimedia, CmsOferta, PaginaPublicaContenido, PaginaPublicaServicio, PAGINA_PUBLICA_BASE } from '../../../servicios/pagina-publica.servicio';

type Seccion = 'resumen'|'inicio'|'nosotros'|'productos'|'ofertas'|'clientes'|'contacto'|'multimedia'|'configuracion';
type PerfilImagen = 'general'|'carrusel'|'banner'|'campana'|'producto'|'oferta'|'logo_cliente'|'imagen_inicio';

@Component({ selector: 'app-pagina-publica-admin', standalone: true, imports: [PaginacionListaComponent, CommonModule, FormsModule, RouterLink, IconoLucideComponent, FechaCalendarioComponent, SelectBonitoDirective], templateUrl: './pagina-publica.html', changeDetection: ChangeDetectionStrategy.Eager,
 styleUrls: ['./pagina-publica.css', './pagina-publica-productos.css'] })
export class PaginaPublicaAdmin {
  form: PaginaPublicaContenido = structuredClone(PAGINA_PUBLICA_BASE);
  seccion: Seccion = 'resumen'; estado?: CmsEstado; multimedia: CmsMultimedia[] = []; ofertas: CmsOferta[] = []; catalogoPublico: CmsCatalogoProducto[] = [];
  empresa: ConfiguracionEmpresa = { nombreEmpresa: 'EL POLLO FRESCO', logoUrl: '' };
  cargando = true; procesando = false; mensaje = ''; error = ''; cambiosLocales = false;
  nuevaOferta: CmsOferta = this.ofertaVacia();
  filtroProductos = '';
  mostrarFormularioCatalogo = false;
  guardandoCatalogoId: number|null = null;
  errorCatalogo = '';
  nuevoCatalogoProducto = this.catalogoVacio();
  readonly menu: Array<{id: Seccion; texto: string; icono: string}> = [
    {id:'resumen',texto:'Resumen',icono:'layout-dashboard'}, {id:'inicio',texto:'Inicio',icono:'house'}, {id:'nosotros',texto:'Nosotros',icono:'users'},
    {id:'productos',texto:'Productos',icono:'shopping-basket'}, {id:'ofertas',texto:'Ofertas',icono:'tags'}, {id:'clientes',texto:'Clientes',icono:'message-square-quote'},
    {id:'contacto',texto:'Contacto',icono:'phone'}, {id:'multimedia',texto:'Multimedia',icono:'images'}, {id:'configuracion',texto:'Configuración',icono:'settings'}
  ];
  readonly perfilesImagen: Array<{id: Exclude<PerfilImagen, 'general'>; titulo: string; medida: string; descripcion: string; icono: string; categoria: string}> = [
    {id:'carrusel',titulo:'Carrusel principal',medida:'1600 × 700 px',descripcion:'Portada horizontal de Inicio.',icono:'images',categoria:'banners'},
    {id:'banner',titulo:'Banner interior',medida:'1600 × 420 px',descripcion:'Lienzo panorámico 80:21; conserva toda la imagen, sin recortarla.',icono:'image',categoria:'banners'},
    {id:'campana',titulo:'Banner de campaña',medida:'1600 × 600 px',descripcion:'Portada completa de Ofertas.',icono:'megaphone',categoria:'ofertas'},
    {id:'producto',titulo:'Producto',medida:'900 × 650 px',descripcion:'Tarjetas del catálogo público.',icono:'shopping-basket',categoria:'productos'},
    {id:'oferta',titulo:'Oferta',medida:'1200 × 750 px',descripcion:'Promociones y campañas.',icono:'tags',categoria:'ofertas'},
    {id:'logo_cliente',titulo:'Logo de cliente',medida:'480 × 240 px',descripcion:'Empresas que confían en nosotros.',icono:'handshake',categoria:'clientes'},
  ];
  constructor(private cms: PaginaPublicaServicio, private config: ConfiguracionEmpresaServicio, private confirmacion: ConfirmacionServicio, route: ActivatedRoute) { const destino=route.snapshot.queryParamMap.get('seccion') as Seccion|null;if(destino&&this.menu.some(item=>item.id===destino))this.seccion=destino;this.cargar(); }
  cargar(): void { this.cargando=true; this.cms.obtenerCms().subscribe({next:e=>{this.estado=e;this.form=structuredClone(e.borrador);this.multimedia=e.multimedia;this.ofertas=e.ofertas;this.catalogoPublico=e.catalogo_publico;this.cargando=false;},error:e=>{this.cargando=false;this.fallar(e,'No se pudo abrir el CMS.');}});this.config.sincronizarConServidor().subscribe({next:r=>this.empresa=r}); }
  cambiar(s:Seccion):void{this.seccion=s;this.limpiarAvisos();} modificado():void{this.cambiosLocales=true;}
  guardarBorrador():void{this.procesando=true;this.limpiarAvisos();this.cms.guardarBorrador(this.form).subscribe({next:()=>{this.procesando=false;this.cambiosLocales=false;this.mensaje='Borrador guardado. Aún no es visible para los clientes.';this.cargarEstado();},error:e=>{this.procesando=false;this.fallar(e,'No se pudo guardar el borrador.');}});}
  async publicar():Promise<void>{const aceptar=await this.confirmacion.confirmar({titulo:'Publicar página web',mensaje:'¿Deseas publicar estos cambios para todos los clientes?',detalle:'El contenido reemplazará la versión visible actualmente. Se guardará una versión para poder recuperarla después.',textoConfirmar:'Sí, publicar',tipo:'normal',icono:'send'});if(!aceptar)return;this.procesando=true;this.limpiarAvisos();const ejecutar=()=>this.cms.publicar().subscribe({next:()=>{this.procesando=false;this.cambiosLocales=false;this.mensaje='Cambios publicados correctamente.';this.cargarEstado();},error:e=>{this.procesando=false;this.fallar(e,'No se pudo publicar.');}});if(this.cambiosLocales)this.cms.guardarBorrador(this.form).subscribe({next:ejecutar,error:e=>{this.procesando=false;this.fallar(e,'No se pudo guardar antes de publicar.');}});else ejecutar();}
  async restaurar(id:number):Promise<void>{const aceptar=await this.confirmacion.confirmar({titulo:'Recuperar versión',mensaje:'¿Deseas recuperar esta publicación como borrador?',detalle:'El contenido publicado actualmente no cambiará hasta que vuelvas a pulsar Publicar.',textoConfirmar:'Recuperar versión',tipo:'advertencia'});if(!aceptar)return;this.cms.restaurar(id).subscribe({next:r=>{this.form=structuredClone(r.contenido);this.cambiosLocales=false;this.mensaje='Versión recuperada como borrador.';},error:e=>this.fallar(e,'No se pudo recuperar la versión.')});}
  subir(e:Event,categoria:string,perfil:PerfilImagen='general',asignar?:(url:string,id:number)=>void):void{const input=e.target as HTMLInputElement;const archivo=input.files?.[0];if(!archivo)return;this.procesando=true;this.limpiarAvisos();this.cms.subirMultimedia(archivo,categoria,'',perfil).subscribe({next:r=>{this.procesando=false;this.multimedia.unshift(r.archivo);if(asignar)asignar(r.archivo.url,r.archivo.cms_multimedia_id);this.modificado();const medida=r.archivo.ancho&&r.archivo.alto?` ${r.archivo.ancho} × ${r.archivo.alto} px.`:'';this.mensaje=perfil==='imagen_inicio'?'Imagen cargada completa, sin recortes ni cambios.':`Imagen adaptada y optimizada correctamente.${medida}`;input.value='';},error:err=>{this.procesando=false;this.fallar(err,'No se pudo procesar la imagen.');input.value='';}});}
  subirSlide(e:Event,i:number):void{this.subir(e,'banners','carrusel',url=>this.form.slides[i].imagen_url=url);}
  subirImagenInicio(e:Event):void{this.subir(e,'banners','imagen_inicio',url=>this.form.imagen_inicio_url=url);}
  ocultarVistaPrevia(evento:Event):void{(evento.target as HTMLImageElement).hidden=true;}
  subirBanner(e:Event,campo:'banner_nosotros_url'|'banner_productos_url'|'banner_clientes_url'|'banner_contacto_url'):void{this.subir(e,'banners','banner',url=>this.form[campo]=url);}
  subirBannerOferta(e:Event):void{this.subir(e,'ofertas','campana',url=>this.form.banner_ofertas_url=url);}
  subirOferta(e:Event):void{this.subir(e,'ofertas','oferta',(_url,id)=>this.nuevaOferta.cms_multimedia_id=id);}
  subirLogoCliente(e:Event,i:number):void{this.subir(e,'clientes','logo_cliente',url=>this.form.logos_clientes[i].imagen_url=url);}
  subirBiblioteca(e:Event,perfil:Exclude<PerfilImagen,'general'>,categoria:string):void{this.subir(e,categoria,perfil);}
  get imagenes():CmsMultimedia[]{return this.multimedia.filter(a=>a.tipo==='imagen');}
  abrirNuevoProducto():void{this.nuevoCatalogoProducto=this.catalogoVacio();this.errorCatalogo='';this.mostrarFormularioCatalogo=true;}
  cancelarNuevoProducto():void{this.mostrarFormularioCatalogo=false;this.errorCatalogo='';}
  get catalogoFiltrado():CmsCatalogoProducto[]{const texto=this.filtroProductos.trim().toLocaleLowerCase();return this.catalogoPublico.filter(p=>!texto||`${p.nombre} ${p.categoria} ${p.descripcion||''}`.toLocaleLowerCase().includes(texto)).sort((a,b)=>a.orden-b.orden||a.cms_catalogo_publico_id-b.cms_catalogo_publico_id);}
  guardarNuevoProducto():void {
    const error=this.validarProductoCatalogo(this.nuevoCatalogoProducto);
    if(error){this.errorCatalogo=error;return;}
    if(this.guardandoCatalogoId!==null)return;
    this.guardandoCatalogoId=0;this.errorCatalogo='';
    this.cms.crearProductoCatalogo(this.datosCatalogo(this.nuevoCatalogoProducto)).subscribe({
      next:r=>{this.catalogoPublico=[...this.catalogoPublico,r.producto];this.nuevoCatalogoProducto=this.catalogoVacio();this.mostrarFormularioCatalogo=false;this.guardandoCatalogoId=null;this.mensaje=`${r.producto.nombre} agregado al catálogo público.`;this.error='';},
      error:e=>{this.guardandoCatalogoId=null;this.errorCatalogo=e?.error?.message||Object.values(e?.error?.errors||{}).flat()?.[0]||'No se pudo crear el producto público.';}
    });
  }
  guardarProductoCatalogo(producto:CmsCatalogoProducto):void {
    const error=this.validarProductoCatalogo(producto);
    if(error){this.errorCatalogo=`${producto.nombre||'Producto'}: ${error}`;return;}
    if(this.guardandoCatalogoId!==null)return;
    this.guardandoCatalogoId=producto.cms_catalogo_publico_id;this.errorCatalogo='';
    this.cms.guardarProductoCatalogo(producto.cms_catalogo_publico_id,this.datosCatalogo(producto)).subscribe({
      next:r=>{this.catalogoPublico=this.catalogoPublico.map(p=>p.cms_catalogo_publico_id===r.producto.cms_catalogo_publico_id?r.producto:p);this.guardandoCatalogoId=null;this.mensaje=`${r.producto.nombre} guardado.`;this.error='';},
      error:e=>{this.guardandoCatalogoId=null;this.errorCatalogo=e?.error?.message||Object.values(e?.error?.errors||{}).flat()?.[0]||'No se pudo guardar el producto público.';}
    });
  }
  subirImagenCatalogo(evento:Event,producto:CmsCatalogoProducto):void {
    const input=evento.target as HTMLInputElement;const archivo=input.files?.[0];if(!archivo||this.guardandoCatalogoId!==null)return;
    this.guardandoCatalogoId=producto.cms_catalogo_publico_id;this.errorCatalogo='';
    this.cms.subirMultimedia(archivo,'productos',producto.nombre,'producto').subscribe({
      next:r=>{
        const datos=this.datosCatalogo({...producto,cms_multimedia_id:r.archivo.cms_multimedia_id,imagen_url:r.archivo.url});
        this.cms.guardarProductoCatalogo(producto.cms_catalogo_publico_id,datos).subscribe({
          next:respuesta=>{this.catalogoPublico=this.catalogoPublico.map(p=>p.cms_catalogo_publico_id===producto.cms_catalogo_publico_id?respuesta.producto:p);this.guardandoCatalogoId=null;this.mensaje=`Foto de ${producto.nombre} actualizada a 900 × 650 px.`;input.value='';},
          error:e=>{this.guardandoCatalogoId=null;this.errorCatalogo=e?.error?.message||'La foto se subió, pero no se pudo asignar al producto.';input.value='';}
        });
      },
      error:e=>{this.guardandoCatalogoId=null;this.errorCatalogo=e?.error?.message||'No se pudo subir la foto del producto.';input.value='';}
    });
  }
  async eliminarProductoCatalogo(producto:CmsCatalogoProducto):Promise<void>{if(this.guardandoCatalogoId!==null)return;const aceptar=await this.confirmacion.confirmar({titulo:'Eliminar producto público',mensaje:`¿Deseas retirar “${producto.nombre}” del catálogo público?`,detalle:'Esta acción no cambia los productos ni las ventas internas.',textoConfirmar:'Eliminar producto',textoCancelar:'Conservar',tipo:'peligro'});if(!aceptar)return;this.guardandoCatalogoId=producto.cms_catalogo_publico_id;this.cms.eliminarProductoCatalogo(producto.cms_catalogo_publico_id).subscribe({next:()=>{this.catalogoPublico=this.catalogoPublico.filter(p=>p.cms_catalogo_publico_id!==producto.cms_catalogo_publico_id);this.guardandoCatalogoId=null;this.mensaje=`${producto.nombre} retirado del catálogo público.`;},error:e=>{this.guardandoCatalogoId=null;this.fallar(e,'No se pudo eliminar el producto público.');}});}
  private validarProductoCatalogo(producto:Pick<CmsCatalogoProducto,'nombre'|'categoria'|'precio_referencia'|'orden'>):string{const nombre=producto.nombre.trim();const categoria=producto.categoria.trim();if(nombre.length<2)return 'Escribe un nombre de al menos 2 caracteres.';if(nombre.length>150)return 'El nombre no puede superar 150 caracteres.';if(!categoria)return 'Escribe una categoría.';if(categoria.length>80)return 'La categoría no puede superar 80 caracteres.';if(producto.precio_referencia!==null&&(!Number.isFinite(Number(producto.precio_referencia))||Number(producto.precio_referencia)<0))return 'El precio debe ser un número igual o mayor que cero.';if(!Number.isInteger(Number(producto.orden))||Number(producto.orden)<0)return 'El orden debe ser un número entero igual o mayor que cero.';return '';}
  private datosCatalogo(producto:Omit<CmsCatalogoProducto,'cms_catalogo_publico_id'|'imagen_url'>|CmsCatalogoProducto):Omit<CmsCatalogoProducto,'cms_catalogo_publico_id'|'imagen_url'>{return{nombre:producto.nombre.trim(),categoria:producto.categoria.trim(),precio_referencia:producto.precio_referencia===null?null:Number(producto.precio_referencia),descripcion:producto.descripcion?.trim()||null,cms_multimedia_id:producto.cms_multimedia_id,visible:Boolean(Number(producto.visible)),orden:Number(producto.orden)};}
  private catalogoVacio():Omit<CmsCatalogoProducto,'cms_catalogo_publico_id'|'imagen_url'>{return{nombre:'',categoria:'',precio_referencia:null,descripcion:'',cms_multimedia_id:null,visible:false,orden:this.catalogoPublico.reduce((max,p)=>Math.max(max,p.orden),-1)+1};}
  get versionesRecientes():CmsEstado['versiones']{return this.estado?.versiones.slice(0,3)??[];}
  get versionesAnteriores():CmsEstado['versiones']{return this.estado?.versiones.slice(3)??[];}
  async eliminarArchivo(a:CmsMultimedia):Promise<void>{const aceptar=await this.confirmacion.confirmar({titulo:'Retirar archivo',mensaje:`¿Deseas retirar “${a.nombre_original}” de la biblioteca?`,detalle:'Si está asignado a una oferta, producto o banner, primero se desvinculará automáticamente. Esta acción no se puede deshacer.',textoConfirmar:'Sí, retirar',textoCancelar:'Conservar archivo',tipo:'peligro'});if(!aceptar)return;this.procesando=true;this.cms.eliminarMultimedia(a.cms_multimedia_id).subscribe({next:r=>{this.procesando=false;this.multimedia=this.multimedia.filter(x=>x.cms_multimedia_id!==a.cms_multimedia_id);this.limpiarUsoLocal(a.cms_multimedia_id);this.mensaje=r?.desvinculados?'Archivo retirado y desvinculado de donde estaba en uso.':'Archivo retirado de la biblioteca.';},error:e=>{this.procesando=false;this.fallar(e,'No se puede retirar el archivo.');}});}
  private limpiarUsoLocal(id:number):void{const fragmento=`/api/pagina-publica/multimedia/${id}`;const campos:Array<'banner_nosotros_url'|'banner_productos_url'|'banner_ofertas_url'|'banner_clientes_url'|'banner_contacto_url'>=['banner_nosotros_url','banner_productos_url','banner_ofertas_url','banner_clientes_url','banner_contacto_url'];for(const campo of campos)if(this.form[campo]?.includes(fragmento))this.form[campo]='';for(const slide of this.form.slides)if(slide.imagen_url?.includes(fragmento))slide.imagen_url='';for(const o of this.ofertas)if(Number(o.cms_multimedia_id)===id)o.cms_multimedia_id=null;for(const p of this.catalogoPublico)if(Number(p.cms_multimedia_id)===id){p.cms_multimedia_id=null;p.imagen_url=null;}}
  agregarSlide():void{this.form.slides.push({titulo:'Nueva promoción',resumen:'Describe el beneficio.',detalle:'',imagen_url:''});this.modificado();}
  async quitarSlide(i:number):Promise<void>{const slide=this.form.slides[i];if(!slide||this.form.slides.length<=1)return;const aceptar=await this.confirmacion.confirmar({titulo:'Quitar diapositiva',mensaje:`¿Deseas quitar “${slide.titulo||'esta diapositiva'}”?`,detalle:'Se eliminarán sus textos y su imagen del borrador de la página.',textoConfirmar:'Sí, quitar',tipo:'peligro',icono:'trash-2'});if(!aceptar)return;this.form.slides.splice(i,1);this.modificado();}
  agregarTestimonio():void{this.form.testimonios.push({autor:'Cliente o negocio',texto:'Escribe aquí su experiencia.'});this.modificado();}
  async quitarTestimonio(i:number):Promise<void>{const testimonio=this.form.testimonios[i];if(!testimonio)return;const aceptar=await this.confirmacion.confirmar({titulo:'Quitar testimonio',mensaje:`¿Deseas quitar el testimonio de “${testimonio.autor||'este cliente'}”?`,detalle:'Dejará de formar parte del borrador de la página pública.',textoConfirmar:'Sí, quitar',tipo:'peligro',icono:'trash-2'});if(!aceptar)return;this.form.testimonios.splice(i,1);this.modificado();}
  agregarLogoCliente():void{this.form.logos_clientes.push({nombre:'Nueva empresa',imagen_url:'',enlace:''});this.modificado();}
  async quitarLogoCliente(i:number):Promise<void>{const logo=this.form.logos_clientes[i];if(!logo)return;const aceptar=await this.confirmacion.confirmar({titulo:'Quitar empresa cliente',mensaje:`¿Deseas quitar “${logo.nombre||'esta empresa'}”?`,detalle:'Su nombre, logo y enlace dejarán de formar parte del borrador.',textoConfirmar:'Sí, quitar',tipo:'peligro',icono:'trash-2'});if(!aceptar)return;this.form.logos_clientes.splice(i,1);this.modificado();}
  async quitarImagenInicio():Promise<void>{if(!this.form.imagen_inicio_url)return;const aceptar=await this.confirmacion.confirmar({titulo:'Quitar imagen principal',mensaje:'¿Deseas quitar la imagen principal de Inicio?',detalle:'El cambio quedará en el borrador hasta que vuelvas a publicar la página.',textoConfirmar:'Sí, quitar',tipo:'advertencia',icono:'trash-2'});if(!aceptar)return;this.form.imagen_inicio_url='';this.modificado();}
  guardarOferta(o:CmsOferta):void{this.procesando=true;this.cms.guardarOferta(o).subscribe({next:()=>{this.procesando=false;this.nuevaOferta=this.ofertaVacia();this.mensaje='Oferta guardada.';this.cargarEstado();},error:e=>{this.procesando=false;this.fallar(e,'No se pudo guardar la oferta.');}});} editarOferta(o:CmsOferta):void{this.nuevaOferta={...o};window.scrollTo({top:0,behavior:'smooth'});} async eliminarOferta(o:CmsOferta):Promise<void>{if(!o.cms_oferta_id)return;const aceptar=await this.confirmacion.confirmar({titulo:'Eliminar oferta',mensaje:`¿Deseas eliminar “${o.titulo}”?`,detalle:'La promoción dejará de estar disponible y esta acción no se puede deshacer.',textoConfirmar:'Sí, eliminar',textoCancelar:'Conservar oferta',tipo:'peligro'});if(!aceptar)return;this.procesando=true;this.cms.eliminarOferta(o.cms_oferta_id).subscribe({next:()=>{this.procesando=false;this.ofertas=this.ofertas.filter(x=>x.cms_oferta_id!==o.cms_oferta_id);this.mensaje='Oferta eliminada correctamente.';},error:e=>{this.procesando=false;this.fallar(e,'No se pudo eliminar la oferta.');}});}
  guardarEmpresa():void{this.procesando=true;this.config.guardarConfiguracionServidor(this.empresa).subscribe({next:r=>{this.empresa=r;this.procesando=false;this.mensaje='Nombre comercial actualizado.';},error:e=>{this.procesando=false;this.fallar(e,'No se pudo actualizar la empresa.');}});} subirLogo(e:Event):void{const input=e.target as HTMLInputElement;const f=input.files?.[0];if(!f)return;this.procesando=true;this.config.subirLogo(f).subscribe({next:url=>{this.empresa={...this.empresa,logoUrl:url};this.procesando=false;this.mensaje='Logotipo actualizado.';},error:err=>{this.procesando=false;this.fallar(err,'No se pudo subir el logotipo.');}});}
  imagen(id?:number|null):string{return this.multimedia.find(x=>x.cms_multimedia_id===+id!)?.url||'';} nombreProductoPublico(id?:number|null):string{return this.catalogoPublico.find(x=>+x.cms_catalogo_publico_id===+id!)?.nombre||'Oferta general';}
  peso(bytes?:number):string{if(!bytes)return '—';return bytes>=1048576?`${(bytes/1048576).toFixed(1)} MB`:`${Math.max(1,Math.round(bytes/1024))} KB`;}
  private ofertaVacia():CmsOferta{return{titulo:'',descripcion:'',cms_catalogo_publico_id:null,precio_normal:null,precio_promocional:null,cms_multimedia_id:null,inicia_en:null,finaliza_en:null,activa:true,orden:0};}
  private cargarEstado():void{this.cms.obtenerCms().subscribe({next:e=>{this.estado=e;this.multimedia=e.multimedia;this.ofertas=e.ofertas;this.catalogoPublico=e.catalogo_publico;}});} private limpiarAvisos():void{this.mensaje='';this.error='';} private fallar(e:any,d:string):void{this.error=e?.error?.message||Object.values(e?.error?.errors||{})?.flat()?.[0]||d;}
}
