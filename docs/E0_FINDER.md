# E0 Finder

E0 Finder shows an outlet only when its dated listing names a qualifying petrol product and separate, credible composition evidence supports that grade. The available price and its original observation date appear separately. The outlet listing does not establish current stock or test a particular batch. Confirm the grade and stock at the pump before relying on the result.

## Evidence used

| Product | Evidence and decision |
| --- | --- |
| IndianOil XP100 | The Ministry of Petroleum and Natural Gas's Lok Sabha answer records IndianOil's statement that XP100 is supplied without ethanol blending. IndianOil also publishes an XP100 outlet roster and the independent Autocar India lab test measured less than 0.20% ethanol in one sample. A ForceGT outlet listing for XP100 must still match the specific IndianOil outlet. |
| Bharat Petroleum Speed 100 | The same Lok Sabha answer names Speed 100 and describes its blend. BPCL advertises Speed 100 as a 100 RON product. A matching BPCL outlet listing must specify Speed 100. Standard SPEED, SPEED 97 and the older BS-IV-labelled listing do not qualify. |
| Hindustan Petroleum poWer100 | The Lok Sabha answer describes the grade as supplied without ethanol blending. The public E0 Finder methodology records a conflicting HPCL statement that the product can contain up to 4.5% ethanol. DriveSentry excludes it pending clearer evidence. |
| Other products | Octane, brand, community map tags and ordinary product names cannot establish composition. XP95, ordinary or E20 petrol and generic premium products do not qualify. |

[Lok Sabha answer No. 782, 23 July 2026](https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU782_7EHBKr.pdf?source=lsapps) · [Copy of the written answer](https://policyindex.ai/in/gazette/parliament-question-ethanol-blending-in-premium-petrol-x4k5bh) · [IndianOil XP100 and official outlet roster](https://iocl.com/xp100) · [BPCL product information](https://www.bharatpetroleum.in/index) · [Autocar India lab sample](https://www.autocarindia.com/auto-features/how-much-ethanol-is-in-your-petrol-437339)

The [public E0 Finder methodology](https://e0fuel.in/about/) describes daily refreshes at 04:07 UTC across retailer sources, a 14-day stale listing threshold, confidence labels tied to direct or roster evidence, and moderated submissions. It distinguishes listings from actual stock. DriveSentry independently uses its existing ForceGT integration in the academic profile. The label does not adopt the reference site's data, interface or retailer calls. Release retains its existing restrictions and may show an empty result.

An outlet listing qualifies for 30 days from its original capture when accompanied by grade-level evidence reviewed within a year of publication. A newer catalogue retrieval does not change that capture. Prices have a separate freshness calculation and can be stale while the outlet's product listing still qualifies.

The Fuel tab and Fuel Assistant open `/fuel/e0`. Older bookmarks to `/fuel/premium` and `/fuel/grades` redirect there. Ordinary station details retain product names and dated observations, including valid premium products. Trip Planner's route station filters cover vehicle fuel, brand and proximity.

## Published catalogue check

The 28 November 2026 index had 104,057 outlets. The app's parser and eligibility rules found 1, 3 and 6 qualifying XP100 listings within 3, 5 and 10 km of the Mysuru preset centre, respectively. The 5 km matches were Vasanth Service Station, Aditya Fuel Station and Steephen John Coco Bandipalya. All three displayed a ₹167.35/L observation from 24 November, classified as stale on 29 November. Aditya's same dated outlet record had petrol at ₹110.44/L and diesel at ₹98.39/L. [Published index](https://github.com/ForceGT/india-fuel-pumps/blob/main/dataset/index.json) · [Mysuru shard](https://github.com/ForceGT/india-fuel-pumps/blob/main/dataset/shards/tdn.b0e1e4bf3541d677.json)
