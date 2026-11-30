# Dela Shopify launch setup

**Target:** December 7, 2026<br>
**Initial market for setup:** United States, prices in USD. Confirm the owner's intended sales region before checkout opens.<br>
**Store:** Existing Dela Shopify store • rmjxfh-7v<br>
**Storefront address:** dela.habari.uk

## Storefront setup

1. Confirm the reactivation price, promotion end date, renewal price, and billing cycle in the existing Shopify admin. The store owner's account shows the actual terms.
2. Import the Dela theme ZIP under **Online Store → Themes → Import theme → Upload zip file** and open the draft preview. Set the store name to **Dela**. Use the supplied draft homepage, native Shopify search, collections, product pages, cart, and checkout path.
3. Under **Products → Import**, preview and import the product CSV with the overwrite option cleared. All five products are drafts with zero stock. The CSV adds each product to one collection. Check that Winter Accessories, Travel & Tech, and Workwear each exist after import, then select them in the homepage editor and add them to the store menu.
4. Add a Contact page using the theme's contact template and confirm messages reach the store's monitored sender email. Add the About copy below and link both pages in the footer.
5. Complete the owner and business information in Shopify, including the monitored support address. Configure the store's approved markets, rates, payment provider and tax settings in Shopify. Check all the footer policy links in the theme preview.
6. In Shopify **Settings → Domains**, enter `dela.habari.uk` as an existing domain. In Cloudflare, identify the current **dela** record or route and save its previous values. Then replace only that subdomain mapping with the Shopify-provided CNAME and verification instructions. Use DNS-only for Shopify and wait for the connected and TLS status. Verify both `https://dela.habari.uk` and `https://habari.uk` in a fresh private window. Recheck any old `dela.habari.uk` tool URLs that may have been shared before changing the routing.

## Launch assortment and pricing

Prices below are draft delivered prices. The cap is the maximum total of supplier cost and shipping before any additional per-order expenses, using an illustrative 2.9% + $0.30 processing fee, 5% reserve and 30% contribution margin target. Round down when applying the cap. Actual fees, supplier prices and quotes may differ.

| Product | Draft price | Item + shipping cap | Supplier listing |
|---|---:|---:|---|
| Touchscreen winter gloves | $19.99 | $12.11 | [CJST105870701AZ](https://cjdropshipping.com/product/men-s-pu-autumn-and-winter-touch-screen-gloves-p-1376435589716512768.html) |
| Knit winter beanie | $16.99 | $10.25 | [CJBQ234054101AZ](https://cjdropshipping.com/product/winter-warm-unisex-dome-brimless-terry-neck-protection-thickened-flat-brim-knitted-hat-p-2503290939521621300.html) |
| Travel cable organizer | $19.99 | $12.11 | [CJJT107047201AZ](https://cjdropshipping.com/product/cable-organizer-bag-travel-electronic-accessories-carrying-case-for-digital-camera-usb-charger-power-bank-storage-bag-box-p-1380028552015122432.html) |
| Foldable desk phone stand | $16.99 | $10.25 | [CJSJ192138601AZ](https://cjdropshipping.com/product/360-degrees-rotate-metal-desk-mobile-phone-holder-stand-for-phone-pad-adjustable-desktop-tablet-holderl-table-cell-phone-stand-p-1735490206582710272.html) |
| Printed V-neck scrub top | $19.99 | $12.11 | Start with the existing Dela CJ catalog. Match the exact supplier item and variants, and confirm package contents before using the working title. |

For each candidate, compare the delivered price with similar listings. Record the SKU and variant, actual warehouse, available quantity, processing time, tracked delivery window, cost, and shipping quote for representative ZIP codes. The public supplier listings show preliminary item prices. A displayed $0.00 freight with missing estimates is an unquoted shipment. Prefer confirmed U.S. stock for seasonal listings. Remove holiday delivery claims unless verified for the customer's destination.

Connect the existing CJ account to the Shopify store. Map each approved Shopify variant to the exact CJ SKU and warehouse. If importing the same item through CJ, link it to the existing draft or remove the duplicate from the catalog before publication. Add authorized supplier images with variant-specific alt text. Verify material, dimensions, pack contents, compatibility and fit. Add the confirmed scrub sizes and measurements. Keep available inventory at zero until the fulfillment mapping and stock are verified.

## Store copy

**About Dela**

Dela brings together useful finds for cold days, trips, desks, and everyday shifts. Explore winter accessories, travel organizers, and workwear in one place. Have a question about a product or an order? Use the Contact page and include your order number if you’ve already placed an order.

**Homepage search title**<br>
Dela | Winter Accessories, Travel Essentials & Workwear

**Homepage search description**<br>
Shop winter accessories, tech organizers, and everyday workwear at Dela. Find practical essentials for trips, desks, cold days, and shifts.

**Contact page**

For product questions or help with an order, send Dela a message through the form below. If you already ordered, include your order number and the email address used at checkout. Please leave payment card details out of your message.

## Policy drafts for owner review

Add these once the real store details are confirmed. Replace every bracketed field before publishing.

**Shipping:** We ship to [supported destinations]. Orders typically take [verified processing range] to prepare. Available shipping options, prices, and estimated delivery windows appear at checkout. When tracking is available, we’ll send it to the email address on your order.

**Returns and refunds:** To request a return, contact [support channel] with your order number within [confirmed return period]. We’ll confirm the eligible items, condition requirements, return address, any return shipping cost, and when to expect a refund. If your order arrived damaged or incorrect, contact us with your order number and a photo of the item and packaging.

**Privacy and terms:** Use Shopify’s policy settings to review the generated policy or provide policies for the business. Confirm the legal business name, address and contact details, which services handle customer data including fulfillment, and the store's actual practices before publication.

## Checkout and fulfillment

- Set up approved variants and only the shipping zones you can fulfill. Run a single-item and mixed-product checkout test against the prices and rates shoppers will see. Also verify an unsupported address is handled correctly.
- Use Shopify test mode behind store password protection. Verify totals, taxes, shipping, order confirmation, inventory behavior, and mobile checkout through an order. Review the CJ mapping without buying or auto-submitting any supplier order. If CJ does not sync test transactions, confirm the product mapping and keep the first live order for manual verification.
- Start with manual review of supplier order, actual freight, current stock, margin, and cash available for fulfillment. Confirm that tracking updates reach Shopify. Keep automatic supplier payment disabled during initial rollout.
- Before removing storefront password protection, confirm live payment readiness, approved inventory and policies, a connected custom domain and a test checkout. Publish the approved products and theme once each item passes.

## Launch promotion

Use verified product photos or your own footage for these two short videos. Share clips through existing channels without paid ads during launch week.

1. **Winter gloves:** Show putting on the gloves and using a supported phone. On-screen copy: “Cold commute? Keep your gloves on.” End with “Shop Winter Accessories at Dela.”
2. **Travel organizer:** Show loose cables becoming a packed pouch. On-screen copy: “Three chargers. One place to find them.” End with “Shop Travel & Tech at Dela.”

Use links tagged with the channel and campaign name. Review product views, add-to-cart activity, orders, and actual margin before adding more items.

## Shopify references

- [Upload a draft theme](https://help.shopify.com/en/manual/online-store/themes/adding-themes)
- [Import products](https://help.shopify.com/en/manual/products/import-export/import-products/)
- [Connect an existing subdomain](https://help.shopify.com/en/manual/domains/add-a-domain/connecting-domains/connect-subdomain)
- [Place a test order](https://help.shopify.com/en/manual/checkout-settings/test-orders)
