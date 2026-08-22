window.INIF_API={
  async content(){const r=await fetch('/api/public/content',{credentials:'same-origin'});if(!r.ok)throw new Error('Content unavailable');return r.json();},
  async whatsapp(){const r=await fetch('/api/public/whatsapp');if(!r.ok)throw new Error('WhatsApp unavailable');return r.json();}
};
