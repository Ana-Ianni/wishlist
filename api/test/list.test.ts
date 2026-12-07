import { describe, expect, it } from 'vitest';
import type { ItemClaim, ShareLink } from '@prisma/client';
import { fetchMetadata, isPublicAddress, parseMetadata, parseProductUrl, tidyTitle, titleFromSlug, withoutSiteName } from '../src/list/metadata.js';
import { FIELD_LIMIT, fieldValuesFor, ownerView, sectionUpdateSchema } from '../src/list/routes.js';

describe('parseProductUrl', () => {
  it('acepta http y https en puertos normales', () => {
    expect(parseProductUrl('https://www.tienda.com.ar/remera?id=1')?.hostname).toBe('www.tienda.com.ar');
  });
  it('rechaza otros protocolos, puertos y credenciales en el link', () => {
    expect(parseProductUrl('file:///etc/passwd')).toBeNull();
    expect(parseProductUrl('javascript:alert(1)')).toBeNull();
    expect(parseProductUrl('http://tienda.com:5432/')).toBeNull();
    expect(parseProductUrl('https://user:pass@tienda.com/')).toBeNull();
    expect(parseProductUrl('no es un link')).toBeNull();
  });
});

describe('isPublicAddress', () => {
  it('bloquea redes internas, loopback y metadata de la nube', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.1', '169.254.169.254', '0.0.0.0', '::1', 'fd00::1', '::ffff:127.0.0.1']) {
      expect(isPublicAddress(ip), ip).toBe(false);
    }
  });
  it('deja pasar direcciones públicas', () => {
    expect(isPublicAddress('8.8.8.8')).toBe(true);
    expect(isPublicAddress('2606:4700::1111')).toBe(true);
  });
  it('fetchMetadata no conecta a la red interna y devuelve solo la tienda', async () => {
    expect(await fetchMetadata(new URL('http://127.0.0.1/admin'))).toEqual({ store: '127.0.0.1' });
    expect(await fetchMetadata(new URL('http://localhost/admin'))).toEqual({ store: 'localhost' });
  });
});

describe('parseMetadata', () => {
  const url = new URL('https://www.tienda-ejemplo.com.ar/p/remera');

  it('prefiere el JSON-LD de Product', () => {
    const html = `<html><head>
      <meta property="og:title" content="Otro título">
      <script type="application/ld+json">{"@graph":[{"@type":"WebPage"},{"@type":"Product","name":"Remera b&aacute;sica","image":["/img/remera.jpg"],"offers":{"@type":"Offer","price":"24900.00","priceCurrency":"ARS"}}]}</script>
    </head></html>`;
    expect(parseMetadata(html, url)).toEqual({
      title: 'Remera b&aacute;sica',
      store: 'tienda-ejemplo.com.ar',
      price: 24900,
      currency: 'ARS',
      imageUrl: 'https://www.tienda-ejemplo.com.ar/img/remera.jpg',
    });
  });

  it('usa OpenGraph cuando no hay JSON-LD, con atributos en cualquier orden', () => {
    const html = `<meta content="Taza de cer&#225;mica" property="og:title">
      <meta property="product:price:amount" content="9.500"><meta property='og:image' content='https://cdn.x.com/t.jpg'>`;
    expect(parseMetadata(html, url)).toMatchObject({ title: 'Taza de cerámica', price: 9500, imageUrl: 'https://cdn.x.com/t.jpg' });
  });

  it('cae en <title> y no inventa precio', () => {
    expect(parseMetadata('<title> Lámpara  de escritorio </title>', url)).toEqual({
      title: 'Lámpara de escritorio',
      store: 'tienda-ejemplo.com.ar',
      price: undefined,
      currency: undefined,
      imageUrl: undefined,
    });
  });

  it('ignora imágenes con protocolos raros', () => {
    expect(parseMetadata('<meta property="og:image" content="javascript:alert(1)">', url).imageUrl).toBeUndefined();
  });
});

describe('ownerView (Tomado es anónimo y lo del link activo no se ve)', () => {
  const claim = (via: 'friend' | 'link', status: 'reserved' | 'gifted', link?: Partial<ShareLink>) =>
    ({ via, status, link: link ? (link as ShareLink) : null }) as ItemClaim & { link: ShareLink | null };

  it('sin reserva: libre', () => {
    expect(ownerView(null)).toEqual({ taken: false, gifted: false });
  });
  it('un amigo lo reservó: tomado, todavía no regalado', () => {
    expect(ownerView(claim('friend', 'reserved'))).toEqual({ taken: true, gifted: false });
  });
  it('un amigo confirmó la compra: regalado', () => {
    expect(ownerView(claim('friend', 'gifted'))).toEqual({ taken: true, gifted: true });
  });
  it('tomado desde un link activo: el dueño no ve nada', () => {
    expect(ownerView(claim('link', 'reserved', { status: 'active' }))).toEqual({ taken: false, gifted: false });
  });
  it('el link venció: pasa a regalado', () => {
    expect(ownerView(claim('link', 'reserved', { status: 'expired' }))).toEqual({ taken: true, gifted: true });
  });
});

describe('titleFromSlug', () => {
  it('arma un nombre legible desde el link, sin códigos de producto', () => {
    expect(
      titleFromSlug(new URL('https://www.mercadolibre.com.ar/audifonos-bluetooth-jbl-soundgear-clips-cobre-marron/p/MLA66006500')),
    ).toBe('Audifonos bluetooth jbl soundgear clips cobre marron');
    expect(titleFromSlug(new URL('https://tienda.com/p/remera-basica-negra.html'))).toBe('Remera basica negra');
  });
  it('no inventa nada si el link no tiene palabras', () => {
    expect(titleFromSlug(new URL('https://tienda.com/p/MLA-123'))).toBeUndefined();
    expect(titleFromSlug(new URL('https://tienda.com/'))).toBeUndefined();
  });
});

describe('parseProductUrl y el rastreo', () => {
  it('quita el #... del link', () => {
    expect(parseProductUrl('https://tienda.com/p/1?color=rojo#reco_item_pos=0')?.toString()).toBe('https://tienda.com/p/1?color=rojo');
  });
});

describe('tidyTitle', () => {
  it('pasa los títulos en mayúsculas a oración, con tildes', () => {
    expect(tidyTitle('PANTALÓN BALOOM HIBISCO')).toBe('Pantalón baloom hibisco');
  });
  it('respeta los títulos que ya tienen minúsculas', () => {
    expect(tidyTitle('Auriculares JBL Tune 520BT')).toBe('Auriculares JBL Tune 520BT');
  });
});

describe('campos por sección', () => {
  it('acepta nombres distintos y rechaza repetidos sin importar mayúsculas', () => {
    expect(sectionUpdateSchema.safeParse({ name: 'Ropa', fields: [{ name: 'Talle' }, { name: 'Color' }] }).success).toBe(true);
    const repeated = sectionUpdateSchema.safeParse({ name: 'Ropa', fields: [{ name: 'Talle' }, { name: ' talle ' }] });
    expect(repeated.success).toBe(false);
    expect(repeated.error?.issues[0]?.path).toEqual(['fields', 1, 'name']);
  });

  it('no deja campos vacíos ni más del límite', () => {
    expect(sectionUpdateSchema.safeParse({ name: 'Ropa', fields: [{ name: '  ' }] }).success).toBe(false);
    const many = Array.from({ length: FIELD_LIMIT + 1 }, (_, i) => ({ name: `Campo ${i}` }));
    expect(sectionUpdateSchema.safeParse({ name: 'Ropa', fields: many }).success).toBe(false);
  });

  it('guarda solo valores de campos de la sección y sin vacíos', () => {
    expect(fieldValuesFor([{ id: 'talle' }, { id: 'color' }], { talle: ' 38 ', color: '', otro: 'x' })).toEqual([
      { fieldId: 'talle', value: '38' },
    ]);
    expect(fieldValuesFor([], { talle: '38' })).toEqual([]);
    expect(fieldValuesFor([{ id: 'talle' }], undefined)).toEqual([]);
  });
});

describe('producto correcto entre recomendados', () => {
  const page = new URL('https://www.libreria.com/productos/una-corte-xr3z9/');
  const ld = (data: unknown) => `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
  const recommended = {
    '@type': 'Product',
    mainEntityOfPage: { '@type': 'WebPage', '@id': 'https://www.libreria.com/productos/percy-jackson/' },
    name: 'EL LADRON DEL RAYO',
    offers: { price: '30000', priceCurrency: 'ARS' },
  };

  it('usa el mainEntity de la página y no el primer recomendado', () => {
    const html =
      ld({ '@type': 'WebPage', mainEntity: { '@type': 'Product', name: 'UNA CORTE DE MELODIAS OLVIDADAS', offers: { price: '51900' } } }) +
      ld(recommended);
    expect(parseMetadata(ld(recommended) + html, page)).toMatchObject({ title: 'Una corte de melodias olvidadas', price: 51900 });
  });

  it('elige el producto que apunta a esta página aunque venga después', () => {
    const html = ld(recommended) + ld({ '@type': 'Product', url: 'https://libreria.com/productos/una-corte-xr3z9', name: 'Una corte' });
    expect(parseMetadata(html, page).title).toBe('Una corte');
  });

  it('si el único producto es de otra página, usa OpenGraph', () => {
    const html = '<meta property="og:title" content="Una corte de melodías">' + ld(recommended);
    expect(parseMetadata(html, page)).toMatchObject({ title: 'Una corte de melodías', price: undefined });
  });
});

describe('títulos con el nombre de la tienda', () => {
  const amazon = new URL('https://www.amazon.com/-/es/SOREL-Botas/dp/B0CMSFHNY2');

  it('saltea el og:title genérico de Amazon y limpia el meta title', () => {
    const html =
      '<meta property="og:title" content="Amazon" /><meta property="og:sitename" content="Amazon" />' +
      '<meta name="title" content="Amazon.com: SOREL Women&#39;s Out N About lV Puffy Waterproof Boot - Arctic Sea : Clothing, Shoes &amp; Jewelry">';
    expect(parseMetadata(html, amazon).title).toBe("SOREL Women's Out N About lV Puffy Waterproof Boot - Arctic Sea");
  });

  it('saca la tienda al principio o al final, y deja el resto como está', () => {
    const tienda = new URL('https://www.tiendita.com.ar/p/1');
    expect(withoutSiteName('Remera blanca | Tiendita', tienda)).toBe('Remera blanca');
    expect(withoutSiteName('Remera blanca - Mi Marca', tienda, 'Mi Marca')).toBe('Remera blanca');
    expect(withoutSiteName('Tiendita', tienda)).toBeUndefined();
    expect(withoutSiteName('Remera - blanca', tienda)).toBe('Remera - blanca');
  });
});
