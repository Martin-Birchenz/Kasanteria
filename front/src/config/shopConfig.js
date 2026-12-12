// Datos del comercio. Es el único lugar donde hay que tocarlos:
// la tienda, el carrito y el pie de página leen de acá.
// Un campo vacío ("") no se muestra en la tienda.
export const shopConfig = {
  name: "Nüdo",
  currency: "ARS",
  shippingNote: "Coordinación de envío personalizada",

  // WhatsApp en formato internacional, sin "+", espacios ni guiones.
  whatsAppNumber: "5493435611122",

  // Completar cuando estén creadas las cuentas. Ejemplos:
  //   email: "nudo.merceria@gmail.com"
  //   instagram: "https://www.instagram.com/nudo.merceria"
  //   facebook: "https://www.facebook.com/nudo.merceria"
  email: "",
  instagram: "",
  facebook: "",

  address: "Nogoyá, Entre Ríos, Argentina",
  hours: "Lun a Sáb: 09:00 a 19:00 hs",
};

// "5493435611122" -> "+54 9 343 561-1122"
export const formatWhatsApp = (n = shopConfig.whatsAppNumber) => {
  const d = String(n).replace(/\D/g, "");
  const m = d.match(/^54(9)?(\d{3})(\d{3})(\d{4})$/);
  return m ? `+54 ${m[1] ? "9 " : ""}${m[2]} ${m[3]}-${m[4]}` : `+${d}`;
};

// Link de WhatsApp a partir de un teléfono argentino escrito como sea
// ("343 555-1234", "0343 4555123", "+54 9 343...").
export const whatsAppLink = (phone) => {
  let d = String(phone || "").replace(/\D/g, "");
  if (!d) return null;
  if (!d.startsWith("54")) d = `549${d.replace(/^0/, "")}`;
  return `https://wa.me/${d}`;
};
