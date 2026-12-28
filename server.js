const express=require("express"),path=require("path"),fs=require("fs"),crypto=require("crypto"),multer=require("multer"),sharp=require("sharp"),session=require("express-session");
const app=express(),PORT=process.env.PORT||8080,DATA=process.env.DATA_DIR||"/data",ORIGINALS=path.join(DATA,"originals"),PREVIEWS=path.join(DATA,"previews"),CATALOG=path.join(DATA,"catalog.json");
for(const dir of [DATA,ORIGINALS,PREVIEWS])fs.mkdirSync(dir,{recursive:true});
app.use(express.json({limit:"1mb"}));
app.use(session({name:"erick.sid",secret:process.env.SESSION_SECRET||"configure-SESSION_SECRET-no-railway",resave:false,saveUninitialized:false,cookie:{httpOnly:true,sameSite:"lax",secure:"auto",maxAge:8*60*60*1000}}));
app.use("/previews",express.static(PREVIEWS,{maxAge:"1h"}));app.use(express.static(path.join(__dirname,"public")));
function readCatalog(){try{return JSON.parse(fs.readFileSync(CATALOG,"utf8"))}catch{return[]}}
function saveCatalog(items){const tmp=CATALOG+".tmp";fs.writeFileSync(tmp,JSON.stringify(items,null,2));fs.renameSync(tmp,CATALOG)}
function slugify(v){return v.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,55)}
function requireAdmin(req,res,next){if(req.session?.admin===true)return next();res.status(401).json({error:"Faça login para continuar."})}
const upload=multer({storage:multer.memoryStorage(),limits:{files:30,fileSize:15*1024*1024},fileFilter:(_r,f,cb)=>["image/jpeg","image/png","image/webp"].includes(f.mimetype)?cb(null,true):cb(new Error("Envie imagens JPG, PNG ou WEBP."))});
app.get("/api/health",(_q,r)=>r.json({status:"ok",app:"Erick Eventos"}));
app.get("/api/events",(_q,r)=>r.json(readCatalog().filter(e=>e.published).map(({photos,...e})=>({...e,photos:photos.map(({id,preview,name})=>({id,preview,name}))}))));
app.get("/api/events/:slug",(q,r)=>{const e=readCatalog().find(x=>x.slug===q.params.slug&&x.published);if(!e)return r.status(404).json({error:"Álbum não encontrado."});r.json({...e,photos:e.photos.map(({id,preview,name})=>({id,preview,name}))})});
app.post("/api/admin/login",(q,r)=>{const pass=process.env.ADMIN_PASSWORD;if(!pass)return r.status(503).json({error:"A senha administrativa ainda não foi configurada na hospedagem."});const a=Buffer.from(String(q.body.password||"")),b=Buffer.from(pass);if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return r.status(401).json({error:"Senha incorreta."});q.session.admin=true;r.json({ok:true})});
app.post("/api/admin/logout",(q,r)=>q.session.destroy(()=>r.json({ok:true})));
app.get("/api/admin/me",(q,r)=>r.json({authenticated:!!q.session?.admin,passwordConfigured:!!process.env.ADMIN_PASSWORD}));
app.post("/api/admin/events",requireAdmin,(q,r)=>{const title=String(q.body.title||"").trim().slice(0,100);if(!title)return r.status(400).json({error:"Informe o nome do evento."});const items=readCatalog(),base=slugify(title)||"album";let slug=base,n=2;while(items.some(e=>e.slug===slug))slug=base+"-"+n++;const e={id:crypto.randomUUID(),slug,title,category:String(q.body.category||"EVENTO").slice(0,30).toUpperCase(),date:String(q.body.date||"").trim().slice(0,40),location:String(q.body.location||"").trim().slice(0,100),description:String(q.body.description||"").trim().slice(0,300),cover:"",photos:[],published:true,createdAt:new Date().toISOString()};items.unshift(e);saveCatalog(items);r.status(201).json(e)});
app.post("/api/admin/events/:id/photos",requireAdmin,upload.array("photos",30),async(q,r)=>{
 const items=readCatalog(),event=items.find(x=>x.id===q.params.id);
 if(!event)return r.status(404).json({error:"Álbum não encontrado."});
 if(!q.files?.length)return r.status(400).json({error:"Selecione pelo menos uma foto."});
 const created=[],failed=[];
 for(const file of q.files){
  const id=crypto.randomUUID(),originalName=id+".jpg",previewName=id+".webp";
  const originalPath=path.join(ORIGINALS,originalName),previewPath=path.join(PREVIEWS,previewName);
  try{
   const resized=await sharp(file.buffer,{failOn:"error"}).rotate().resize({width:600,height:450,fit:"inside",withoutEnlargement:true}).webp({quality:52,effort:4}).toBuffer();
   const meta=await sharp(resized).metadata();
   if(!meta.width||!meta.height)throw new Error("Não foi possível identificar as dimensões da imagem.");
   const watermark=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${meta.width}" height="${meta.height}" viewBox="0 0 ${meta.width} ${meta.height}"><g transform="rotate(-24 ${meta.width/2} ${meta.height/2})" fill="white" fill-opacity=".5" font-family="Arial,sans-serif" font-size="${Math.max(18,Math.round(meta.width/18))}" font-weight="bold" text-anchor="middle"><text x="${meta.width/2}" y="${meta.height*.38}">ERICK EVENTOS</text><text x="${meta.width/2}" y="${meta.height*.72}">ERICK EVENTOS</text></g></svg>`);
   await sharp(resized).composite([{input:watermark}]).webp({quality:54,effort:4}).toFile(previewPath);
   await sharp(file.buffer,{failOn:"error"}).rotate().jpeg({quality:94}).toFile(originalPath);
   const photo={id,preview:"/previews/"+previewName,originalKey:originalName,name:String(file.originalname||"fotografia").slice(0,140)};
   event.photos.push(photo);created.push({id,preview:photo.preview,name:photo.name});if(!event.cover)event.cover=photo.preview;
  }catch(err){
   console.error("Falha ao processar imagem",file.originalname,err);
   for(const target of [originalPath,previewPath])try{fs.unlinkSync(target)}catch(_){}
   failed.push({name:String(file.originalname||"fotografia").slice(0,100),error:"Formato inválido ou imagem danificada."});
  }
 }
 event.photoCount=event.photos.length;
 if(created.length)saveCatalog(items);
 if(!created.length)return r.status(422).json({error:"Nenhuma foto foi processada. Verifique se os arquivos são imagens válidas.",failed});
 r.status(201).json({uploaded:created.length,photos:created,failed});
});
app.get("/api/admin/events",requireAdmin,(_q,r)=>r.json(readCatalog()));

function removeStoredPhoto(photo){
 const files=[[ORIGINALS,photo.originalKey],[PREVIEWS,path.basename(photo.preview||"")]];
 for(const [dir,key] of files){if(!key)continue;const target=path.join(dir,path.basename(key));try{fs.unlinkSync(target)}catch(err){if(err.code!=="ENOENT")throw err}}
}
app.delete("/api/admin/events/:id/photos/:photoId",requireAdmin,(q,r)=>{
 const items=readCatalog(),event=items.find(e=>e.id===q.params.id);
 if(!event)return r.status(404).json({error:"Álbum não encontrado."});
 const index=event.photos.findIndex(p=>p.id===q.params.photoId);
 if(index<0)return r.status(404).json({error:"Fotografia não encontrada."});
 const [photo]=event.photos.splice(index,1);
 try{removeStoredPhoto(photo)}catch(err){console.error(err);return r.status(500).json({error:"Não foi possível remover os arquivos da fotografia."})}
 event.photoCount=event.photos.length;event.cover=event.photos[0]?.preview||"";saveCatalog(items);r.json({ok:true,remaining:event.photos.length});
});
app.delete("/api/admin/events/:id",requireAdmin,(q,r)=>{
 const items=readCatalog(),index=items.findIndex(e=>e.id===q.params.id);
 if(index<0)return r.status(404).json({error:"Álbum não encontrado."});
 const [event]=items.splice(index,1);
 try{for(const photo of event.photos)removeStoredPhoto(photo)}catch(err){console.error(err);return r.status(500).json({error:"Não foi possível remover todos os arquivos do álbum."})}
 saveCatalog(items);r.json({ok:true});
});

app.use((err,_q,r,_n)=>{if(err instanceof multer.MulterError)return r.status(400).json({error:err.code==="LIMIT_FILE_SIZE"?"Cada foto pode ter no máximo 15 MB.":"Limite de envio excedido (até 30 fotos por vez)."});if(err)return r.status(400).json({error:err.message||"Erro ao enviar arquivos."});r.status(500).json({error:"Erro interno."})});
app.get("/admin",(q,r)=>r.sendFile(path.join(__dirname,"public","admin.html")));
app.get("/galeria/:slug",(_q,r)=>r.sendFile(path.join(__dirname,"public","gallery.html")));
app.get("*",(_q,r)=>r.sendFile(path.join(__dirname,"public","index.html")));
app.listen(PORT,"0.0.0.0",()=>console.log("Erick Eventos rodando na porta "+PORT));