import {directPayPalStatus} from '@/lib/paypal';
import Link from 'next/link';
import {ArrowDown, ArrowUpRight} from 'lucide-react';
import {notFound} from 'next/navigation';
import {isOwnerEmail} from '@/lib/server';
import AcademyShop from '@/components/academy-shop';
import {frontPhotos,originalPhotos} from '@/lib/shop-front';
import ShopGallery from '@/components/shop-gallery';
import {getChatGPTUser,requireChatGPTUser} from '@/app/chatgpt-auth';
import {merchantStatus} from '@/lib/sumup';
import {products,deliveryMethods} from '@/lib/shop';
import './shop.css';
export const dynamic='force-dynamic';
export const metadata={title:'Academy shop'};
export default async function Shop({searchParams}:{searchParams:Promise<{preview?:string}>}){
  const preview=(await searchParams).preview==='1';
  const user=preview?await requireChatGPTUser('/shop?preview=1'):await getChatGPTUser();
  if(preview&&(!user||!await isOwnerEmail(user.email)))notFound();
  // The design preview can show the gallery without production customer data.
  if(!preview && !process.env.TURSO_DATABASE_URL && process.env.VERCEL_ENV!=='production'){
    return <section className="academy-shop"><ShopGallery photos={originalPhotos}>
      <span className="academy-eyeline">Savannah Sky</span>
      <h1>Academy <em>shop</em></h1>
      <p>Visit the live shop for current products and availability.</p>
      <a className="button" href="https://www.savannahsky.co.uk/shop">Visit the live shop <ArrowUpRight size={17} aria-hidden="true"/></a>
    </ShopGallery></section>;
  }
  const [items,methods,merchant,paypal,photos]=await Promise.all([products(preview,!preview),deliveryMethods(preview),merchantStatus().catch(()=>null),directPayPalStatus().catch(()=>null),frontPhotos().catch(()=>originalPhotos)]);
  return <section className="academy-shop">
    <ShopGallery photos={photos}>
      <span className="academy-eyeline">Savannah Sky</span>
      <h1>{preview?'Shop preview':<>Academy <em>shop</em></>}</h1>
      <p>{preview?'For staff. Try products, stock levels and basket totals here. Hidden products, inactive discounts and delivery options are included.':items.length?'Explore student kits and nail supplies for your training.':'Preview the tools for your nail desk. Student kits and nail supplies are coming soon.'}</p>
      <div className="shop-intro-links">
        {preview?<a className="underlink" href="/admin?tab=Shop">Back to shop management</a>:<>
          <a className="button" href={items.length?'#products':'#equipment'}>{items.length?'Browse products':'View the collection'} <ArrowDown size={17} aria-hidden="true"/></a>
          {items.length||user?<Link className="underlink" href="/shop/orders">My shop orders</Link>:<Link className="shop-route" href="/courses">Explore courses <ArrowUpRight size={16} aria-hidden="true"/></Link>}
        </>}
      </div>
    </ShopGallery>
    <div className="studio-wrap shop-purchase">
      <AcademyShop key={preview?'preview':'shop'} preview={preview} items={items} methods={methods} ready={Boolean(merchant?.code)} paypal={Boolean(paypal)} signedIn={Boolean(user)}/>
    </div>
  </section>;
}
