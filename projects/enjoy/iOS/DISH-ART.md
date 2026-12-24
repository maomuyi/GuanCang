# ENJOY 新加坡菜图

2026 年 12 月 16 日使用 Codex 内置 `image_gen` 为八种菜式各生成一张示意图，12 月 17 日再补五种。原始输出为 PNG，应用随包保存 JPEG，每个菜式只放一份。首页、菜单和清单通过 [dish-art.js](V2/dish-art.js) 引用同一文件。图片不代表门店实拍。

[其他菜式的图片署名与许可](SG-SOURCES.md#本次新增的-wikimedia-commons-参考照片) · [复用与维护](SINGAPORE.md)

## 生成记录

### 2026 年 12 月 22 日 · 全部菜单

逐组核对 330 组内置菜单，原有 7,085 条缺图，418 条使用旧参考图。内置 `image_gen` 按四行四列生成菜式图集，统一使用偏暖的侧光、深色背景和食物近景。按格导出独立的 `images/menuitem-*.jpg`，菜单按需加载，详情页使用同一文件。菜品示意图不保证门店实际摆盘、配料或餐具。

补图后，3,827 张新图片与原有菜图合计覆盖 8,028 条记录。相同菜式的不同规格可使用同一张图。每个菜品编号仍归各自的门店所有。同一个名称有不同含义时，在[配图表](V2/menu-art.js)的分店例外中单独指定，例如巧克力馅饼与巧克力饮品、鰤鱼刺身与鰤鱼握寿司。保留原有的 Commons 图片和署名，供旧记录使用。

更新菜单时按[目录校验流程](SINGAPORE.md#维护与校验)检查缺图、无效文件、重复内容和未引用图片。门店代表菜和套餐菜序分开维护。

### 2026 年 12 月 22 日 · 补齐门店封面

为 120 组菜单的 126 家门店选定主营菜或代表套餐。共用 83 张图，其中 79 张由内置 `image_gen` 生成，长边 1,120 像素。另有 6 家沿用已有的叻沙、福建炒虾面、仁当牛肉和香料炸鸡椰浆饭图片。图中食材、摆盘及套餐搭配仅供示意。

- [门店菜单](V2/sg-catalog.js)的 `cover` 指向本店实际收录的菜品标识。客家擂茶饭归入主食。果汁店展示鲜榨果汁，火锅店展示可涮煮的拼盘或套餐。
- [配图表](V2/dish-art.js)按菜式共用文件。肉脞面与潮州香菇肉脞面共图。干拌鱼丸面与潮州鱼丸汤面、炒虾面与虾汤面、四川麻辣锅与麻辣香锅分别配图。共图不会合并菜名、价格、份量或套餐时段。
- [门店图片检查](restaurant-art-check.cjs)验证全部封面均可解码，普通门店的封面来自本店菜单。专属餐厅封面单独核对。

### 2026 年 12 月 22 日 · 菜品搜索与内页复查

用内置 `image_gen` 新增 24 张示意图，长边 1,120 像素。与首批相同，保留 AI 标识。24 张用于 156 家门店的封面，菜名、规格和标价从各自分店读取。

- 南洋菜包括海鲜叻沙、鸡肉沙爹、仁当牛肉、虾酱鸡、炒粿条、炒福建面、黑胡椒蟹和三水姜茸鸡。
- 其余中餐包括牛肉面、云吞汤、叉烧、虾饺、四川麻辣锅和元盅鸡汤。
- 日式菜和拉面包括炙烧猪肉饭、鸡肉串、牛油果炸虾卷和招牌三虾虾皇汤面。
- 西餐与甜品包括牛肉酱意面、牛肉千层面、西冷牛排、炭烤牛排、葡式烤鸡和白菊花冰淇淋。

鸡肉串只用于串烧分类，避免与沙爹等其他鸡肉菜共图。海鲜叻沙与加东叻沙各有一张汤面图，干拌叻沙独立配图。演示相册和手记使用模拟随拍，菜单图不写入个人照片字段。

### 2026 年 12 月 22 日 · 餐厅目录

用内置 `image_gen` 为以下菜品单独生成近景，横幅和缩略图共用一份 JPEG，长边 1,120 像素。光线以暖色侧逆光为主，主体靠近画面中上部，给餐厅名和门店信息留出暗部。菜单中保留 AI 来源提示。

- 新加坡菜与南洋菜包括加东叻沙、干拌叻沙、半只油鸡、油鸡饭、招牌白斩鸡、海南鸡饭、香料炸鸡椰浆饭、肉骨茶、咖喱卜、酥油薄饼、豆浆和泰式炒河粉。
- 日式餐点包括鳗鱼饭、牛丼和唐扬鸡。其余包括可颂、鸡蛋美乃滋潜艇堡、芝士汉堡、ShackBurger、玛格丽特披萨、墨西哥卷饼和炸鱼薯条。
- 图像按 [菜品标识](V2/dish-art.js) 精确对应，共 23 个标识。发起人肉骨茶和同做法的清汤肉骨茶共用一张。汤叻沙与干拌叻沙、白斩鸡与海南鸡饭、半只油鸡与油鸡饭各有对应图片。

### [辣椒蟹](V2/images/chilli-crab.jpg)

```text
One photorealistic editorial food photograph, vertical 2:3 portrait crop, full bleed. Singapore CHILLI CRAB. The kind of exquisite, intensely appetising photograph that opens a culinary documentary set on the Singapore river at dusk. A very large real orange-vermilion cooked mud crab prepared Singapore style, rich glossy tomato-chilli-egg gravy with delicate shreds of egg, two cracked claws, an unmistakable glossy scarlet patterned mud crab top shell resting on the arranged pieces, tiny coriander leaf accents and scallion, piled generously on one low white porcelain platter. At the upper right edge, soft bokeh of a tiny bowl of two golden fried mantou just visible. No other food. Camera very close, at a low three-quarter angle, gorgeous hard rim of late sunlight slanting from upper left hits the shell and shimmering sauce, a curl of real steam dissolving in a petrol teal to near-black background with a few out-of-focus amber waterfront lights in distance. Evocative real shadows, tactile, a little messy, very high detail, rich warm reds against dark teal. Platter fills the width, slight crop at sides, focus on the crab occupying the upper-middle of the photo with the most recognisable shell and claw between 21% and 52% down the image. Leave top 15% softly dark and simple. The bottom quarter is subdued out-of-focus dark teak table below the plate. A single authentic cinematic food photo, no hands, no cutlery, no humans, no lettering, no graphics, no text, no logos or watermarks, no UI design, no collage, no overlaid gradient.
```

### [咖椰牛油吐司](V2/images/kaya-toast.jpg)

```text
Vertical 2:3 portrait aspect photograph, exquisite and intimate photoreal editorial food photography. A Singapore kopitiam breakfast. Hero is four small rectangular finger sandwiches of extremely thin, crisp, golden kaya toast with no crust, layered with translucent golden caramel kaya and generous clean slices of cold pale butter, casually leaning together in a neat pile on a small off-white ceramic plate with traditional green rim. In the background in soft focus at upper right a small white porcelain kopitiam cup with green floral pattern filled with dark kopi and a little wisp of steam. On left just a glimpse of a small saucer of two traditional Singapore SOFT boiled eggs cracked into a bowl with glossy liquid whites and two orange yolks, few drops of dark soy, white pepper. In a sunlit airy old Singapore shophouse in early morning. Bright diagonal amber light coming through slatted shutters on the left, warm distinctive shadows across the ivory stone tabletop, delicate deep emerald and honey bokeh in the background. Eye-level at a 30-degree angle, close, rich crispy toast texture, candid yet precise, gorgeous strong film colors and subtle film grain. Toast is sharp and centered just above midpoint, fills 82% of the width around 38% height. Upper 16% softly dark defocused green tiles. Bottom 25% spare shadowed tabletop in foreground. Photograph only. No text, lettering, people, branding or cutlery. No graphics, no layouts or overlay.
```

### [干拌叻沙](V2/images/dry-laksa.jpg)

```text
Create ONE photoreal vertical 2:3 culinary photograph of a beautifully plated Peranakan DRY LAKSA, the Singapore dish. Not a soup: glossy, thick, short white rice vermicelli strands coated in rich creamy orange-red laksa rempah, glistening grains of ground dried shrimp, three large natural peeled pink tiger prawns curved into C shapes, fresh fine julienned dark green laksa leaf garnish, a little sliced red chilli and fine cucumber, nothing else. Presented in an elegant ivory-and-celadon antique Peranakan ceramic shallow dish with hand painted intricate floral scalloped rim on a deep jade emerald glazed tile table. Very tight appetizing close up, slightly off-centre overhead three-quarter view, 55 degrees, bright diagonal natural window light with deep dramatic emerald shadows. A corner of an empty tea glass hazy at upper right. Premium Singapore culinary documentary cover, analog warmth, luminous coral shellfish and orange textured noodles contrast the dark green, absolutely believable food texture and luxurious tableware. The plate spans the full width, edge very slightly cropped on both sides. The prawns and most visually exciting detail are centered 38% down the photograph, the top 12% a quiet dark background, the lower quarter a shadow falling onto table just under the near rim. Single undivided photograph without UI, words, letters, logos, menu, humans, utensils or graphics.
```

### [小笼包](V2/images/xiao-long-bao.jpg)

```text
A single portrait 2:3 high-end food editorial photograph of freshly steamed Shanghai xiao long bao in a real dim sum restaurant in Singapore. One plump delicate translucent soup dumpling suspended just above a round bamboo steamer held neatly by two slim dark wooden chopsticks entering diagonally from the right, no hand or person visible. The focal dumpling is perfectly pleated, luminous glowing ivory in raking window light, a small teardrop of moisture on its thin curved skin, at the centre about 36 percent from the top of the image. Five more dumplings rest on a linen cloth inside a honey-coloured steamer filling the lower part of the photograph. Gentle plumes of steam, atmospheric deep warm oxblood red and espresso lacquered wood background with a few golden lights, soft bokeh, beautiful backlight on steam. Moody, elegant premium Chinese food documentary photography, tactile believable textures and soft shadows, 85mm macro, portrait. Slightly blurred lower quarter on bamboo steamer edge, upper left dark and uncluttered. A single full bleed image. No words lettering signs labels logos menus diagrams watermarks UI extra utensils hands or people.
```

### [三文鱼握寿司](V2/images/salmon-nigiri.jpg)

```text
Photorealistic portrait 2:3 cinematic restaurant still of a pair of exquisite fresh SALMON NIGIRI SUSHI. Precise, understated Japanese sushi: two hand-shaped oblong mounds of short-grain sushi rice with a slice of glistening fresh raw orange Atlantic salmon draped over each, delicate pale cream marbling stripes; no other topping. The nearer nigiri is hero, pin sharp with defined rice grains, transverse diagonal composition in the centre upper half, the second piece sits slightly behind. Minimal graphite hand thrown Japanese stoneware rectangular platter with a little pale ginger and moss green wasabi to the side, resting on a warm honey-coloured hinoki sushi counter. Upper 18 percent a deep indigo, softly defocused Japanese chef's apron without showing the chef. A warm ray of window light and dramatic shadow across the counter and plate. Lower quarter falls off into warm deep shadows. Intimate tactile food documentary editorial art direction. Shot at the table at a 24 degree angle, 85mm lens, narrow depth of field, luminous natural colour. One photograph only, no humans, no chopsticks, no type, no logos, no interface, no words or letters.
```

### [炸馒头](V2/images/fried-mantou.jpg)

```text
Square 1:1 single editorial food photograph for a Singapore restaurant guide, tight and luscious, lifelike. The dish is four deep-fried MINI MANTOU (Chinese steamed bread rolls fried till evenly golden, usual accompaniment to Singapore chilli crab). Four small pillow-like smooth-sided, plump, pale gold and amber rolls, very lightly crisp, curved top with a little crease at each end, delicate condensation on the rim of a small low white porcelain plate. One front bun is pulled in two revealing the very fine fluffy Chinese white milk bread crumb, no filling, no sprinkle, not dumplings. No dip or decoration. Dish centered, occupies three quarters of the frame. Warm, directional, low left light shining across a dark teak table at a waterside zi char restaurant in Singapore, suggesting twilight with a subtle ink-teal background. Real falloff, textured highlights and richly coloured shadows, close at 40-degree angle. A quiet, elegant appetizing documentary food photograph. No people, hands, lettering, graphic, logos, UI, utensils, watermarks or text. This is a picture of the food only.
```

### [参巴空心菜](V2/images/sambal-kangkong.jpg)

```text
Single square premium food photograph. Authentic Singaporean sambal kangkong from a seaside seafood kitchen. A heaped generous family portion of water spinach wok fried in belacan sambal. Clearly show numerous long cut tubular hollow bright green stalks with slender wilted glossy dark emerald green kangkong leaves and bits of chunky reddish brown ground chilli paste and fried shallot interspersed in the greens. A little deep burnt orange sambal oil pools on the low ivory oval ceramic serving plate, tiny wisp of steam, touch of wok char, almost no garnish. Moody directional light rakes across the springy stems in the centre, overhead three-quarter close view. Dark teak table, elegant natural textures, a faint teal dusk reflection and warm amber highlights, shadow, a professional Singapore food documentary close-up with believable natural serving and real imperfections. The greens should look hot, crisp, intensely savoury. The dish fills the frame while retaining the rim of the serving plate. No other dishes, meat, whole shrimps, rice, herbs or condiments on the table. No branding, text, UI, people, utensils or watermark.
```

### [排骨蛋炒饭](V2/images/pork-chop-rice.jpg)

```text
One high-end editorial food photograph, square 1:1, authentic Chinese fried rice with pork chop and eggs as served in a Taiwanese restaurant in Singapore. A low mound of golden-white, light, fluffy egg fried rice, where the individual pearly short grains, tender yellow scrambled egg curds, and finely sliced green onion are visible. Atop it a single boneless thin fried Taiwanese-style pork loin chop with thin golden brown dappled crust, sliced crosswise into six thick, distinct slightly fanned strips, their pale, juicy interior visible. No bread crumbs or panko, no garnish or sauces on top of the pork. Ivory porcelain plate with a broad rim on a warm walnut table. Intimate 45-degree close food photography. Afternoon sun from an off frame high window, strong light falling across the centre of the plate, gentle steam, a few stray grains. Natural colour, evocative shadows, elegant but relaxed. Food occupies 78 percent of the image with a fully recognisable white plate rim and dark, softly blurred backdrop. No background clutter, drinks, human hands, utensils, logos, text, letters, graphics or watermark. No other food.
```

## 12 月 17 日新增

牛肉胡椒饭、药材烧鸭、招牌炸鸡、福建海鲜卤面和红烧和牛肉面共覆盖 97 家分店。每张图由以下提示词单独生成，保留菜名原有的图片标识。福建海鲜卤面两种规格共用一张图，红菇版、砂锅版单独识别。

### [牛肉胡椒饭](V2/images/beef-pepper-rice.jpg)

```text
Portrait 2:3 single full-bleed editorial food photograph for ENJOY Singapore, exceptional fine food documentary style, photorealistic. One dish only. Composition must also read in a wide crop centered at 45% image height. Side-lit through an unseen window, soft falloff into dark warm ambient restaurant bokeh above, glistening appetizing natural textures. Keep the food centered, generous and recognisable, light on the upper-middle food, shadows filling corners. No human, lettering, packaging, utensils, menu, branding, graphic overlay, logo, interface, copy, frame, or watermark. A very hot Japanese teppan beef pepper rice served on a round matte black cast iron skillet atop a wooden trivet on a walnut table. At the centre a neat dome of pearly Japanese rice topped by sweet yellow corn kernels, a small knob of butter starting to melt, finely chopped scallions and freshly ground black pepper. Scattered paper-thin, curled sizzling seared beef slices surround the rice, brown caramelized edges. Faint wisps of real steam. Intimate close 40-degree angle.
```

### [药材烧鸭](V2/images/herbal-roast-duck.jpg)

```text
Portrait 2:3 single full-bleed editorial food photograph for ENJOY Singapore, exceptional fine food documentary style, photorealistic. One dish only. Composition must also read in a wide crop centered at 45% image height. Side-lit through an unseen window, soft falloff into dark warm ambient restaurant bokeh above, glistening appetizing natural textures. Keep the food centered, generous and recognisable, light on the upper-middle food, shadows filling corners. No human, lettering, packaging, utensils, menu, branding, graphic overlay, logo, interface, copy, frame, or watermark. Singapore Chinese herbal roast duck chopped into thick, cleanly sliced skin-on duck pieces neatly fanned out on an ivory oval porcelain plate on an old burgundy wood table. The glossy mahogany skin has subtle caramelized bubbles and crisp edges, moist cooked meat and thin fat layers visible. A small pool of amber herbal jus, a few red goji berries and thin slices of Chinese angelica root on top. Warm, raking backlight, deep red brown background, 85mm lens from a slightly elevated side angle.
```

### [招牌炸鸡](V2/images/chickenjoy.jpg)

```text
Portrait 2:3 single full-bleed editorial food photograph for ENJOY Singapore, exceptional fine food documentary style, photorealistic. One dish only. Composition must also read in a wide crop centered at 45% image height. Side-lit through an unseen window, soft falloff into dark warm ambient restaurant bokeh above, glistening appetizing natural textures. Keep the food centered, generous and recognisable, light on the upper-middle food, shadows filling corners. No human, lettering, packaging, utensils, menu, branding, graphic overlay, logo, interface, copy, frame, or watermark. A close, cinematic still of freshly fried Filipino-style bone-in crispy golden chicken, one drumstick and one thigh, on a small plain warm white stoneware plate. Beautiful real irregular craggy flaky crisp breading with delicate amber highlights, one little ceramic ramekin of smooth silky brown gravy behind. No sides or garnish. Warm oak table, afternoon eatery in the softly out-of-focus background. Shot at a low 25-degree angle at table level.
```

### [福建海鲜卤面](V2/images/fujian-seafood-lor-mee.jpg)

```text
Portrait 2:3 single full-bleed editorial food photograph for ENJOY Singapore, exceptional fine food documentary style, photorealistic. One dish only. Composition must also read in a wide crop centered at 45% image height. Side-lit through an unseen window, soft falloff into dark warm ambient restaurant bokeh above, glistening appetizing natural textures. Keep the food centered, generous and recognisable, light on the upper-middle food, shadows filling corners. No human, lettering, packaging, utensils, menu, branding, graphic overlay, logo, interface, copy, frame, or watermark. An authentic bowl of Fujian Putian seafood lor mee in a deep fine white porcelain bowl. Thick ivory wheat noodles folded through a light, silky, very pale creamy-white slightly thickened broth. Two small orange cooked prawns, a few clams in striped shells, tender small greens and bites of soft napa cabbage nestled among the noodles. Slight steam, a glimpse of a blurred blue green ceramic cup behind on dark wood. Shot diagonally down at about 43 degrees. The broth is pale ivory, no dark sauce, no red mushrooms.
```

### [红烧和牛肉面](V2/images/braised-wagyu-noodles.jpg)

```text
Portrait 2:3 single full-bleed editorial food photograph for ENJOY Singapore, exceptional fine food documentary style, photorealistic. One dish only. Composition must also read in a wide crop centered at 45% image height. Side-lit through an unseen window, soft falloff into dark warm ambient restaurant bokeh above, glistening appetizing natural textures. Keep the food centered, generous and recognisable, light on the upper-middle food, shadows filling corners. No human, lettering, packaging, utensils, menu, branding, graphic overlay, logo, interface, copy, frame, or watermark. An intimate 42-degree view of Chinese braised beef broth noodles with Wagyu. A deep dark blue glazed ceramic bowl on a dark walnut table. Golden ivory wheat noodles curling in a clear dark amber brown braised broth topped with tender cooked thin folds of richly marbled Wagyu beef, a couple bright green baby bok choy, chopped green scallions. A light glisten of tiny oil droplets and steam caught in side light. Quiet intimate setting, no other dishes.
```


## 餐厅精选与请柬

2026 年 12 月 20 日用 Codex 内置 `image_gen` 生成七幅独立的餐饮场景，保存为本地 JPEG。它们用于表达菜系或空间氛围，不能作为到访、供应、过敏原或包间布置的证据。店名和文字在界面中排版。更换图片时核对竖屏、横屏与收起后的裁切。

| 用途 | 画面 |
| --- | --- |
| Odette | [上酱中的法式海鲜](V2/images/salon-gallery.jpg) |
| Burnt Ends | [炉火和长桌](V2/images/salon-dempsey.jpg) |
| Les Amis | [酒杯与冬季餐桌](V2/images/salon-amis.jpg) |
| Summer Pavilion | [粤式茶席](V2/images/salon-pavilion.jpg) |
| Labyrinth | [海味与碎冰](V2/images/salon-esplanade.jpg) |
| Candlenut | [娘惹花蟹咖喱](V2/images/salon-candle.jpg) |
| 客人请柬 | [白兰、餐巾与烛光](V2/images/salon-invitation.jpg) |

## 2026 年 12 月 21 日精选菜单

本次用内置 `image_gen` 生成 5 组图片和 1 张单图，按下列顺序分别导出为 JPEG。25 张单点菜图按菜式原名复用，另 28 张只在品鉴套餐中展示。配图不代表餐厅实拍，不能用图片判断菜品配料、份量和供应情况。

### 法式冬季套餐

[lobster](V2/images/menu-lobster.jpg) · [caviar-scallops](V2/images/menu-caviar-scallops.jpg) · [venison](V2/images/menu-venison.jpg) · [clementine](V2/images/menu-clementine.jpg) · [caviar-potato](V2/images/menu-caviar-potato.jpg) · [truffle-tart](V2/images/menu-truffle-tart.jpg) · [duck](V2/images/menu-duck.jpg) · [souffle](V2/images/menu-souffle.jpg) · [chestnut](V2/images/menu-chestnut.jpg)

```text
Make ONE SQUARE FOOD PHOTOGRAPHY CONTACT SHEET asset. Nine separate photographs arranged edge to edge in a strict 3 by 3 grid of equal square cells. No space, no lines, no white gutters, no rounded corners, no titles, no letters, absolutely no typography or graphics. Three columns and three rows, boundaries exactly at 1/3 and 2/3. This is a texture atlas of small menu illustrations for a fine dining app. Every shot is an independent macro photograph, true-to-life artistic food photography, good enough for a fine art cookbook on Singapore's French cuisine. Keep the identifiable subject centered within its own square and make each shot visually distinct. Rich tactile textures, very shallow depth of field but the focal food is crisp, appetizing natural light from a high side window, soft deep shadows, variety of understated ivory or black ceramic plates, no decorations outside the subject, no hands or cutlery. The food should fill 70 percent of each shot. Rows from top left to lower right, exactly:
ROW ONE: (1) a coral-red cooked lobster medallion with fine herbs and tiny pearls of golden sauce on cream china; (2) Two plump, caramelized scallops with a tiny quenelle of black caviar and pale yellow beurre blanc, white porcelain; (3) Two small pieces of sliced rare venison with shaved black truffle, juniper, autumn red wine jus in a broad bowl.
ROW TWO: (4) Fresh orange clementine segments and cubes of translucent Earl Grey tea jelly in a velvety delicate little citrus dessert; (5) a dark mound of glistening black caviar on delicately overlapping rose-petal-shaped thin potatoes arranged as a flower, minimalist bright garnish; (6) thin round black truffle tart with concentric overlapping thin black truffle slices on dark stoneware.
ROW THREE: (7) A beautiful roasted French duck breast, sliced pink, glazed celeriac next to it, dark jus, ivory plate; (8) a dramatic puffed-up dark chocolate souffle in a white porcelain ramekin with a single ivory scoop of vanilla ice cream nestled into the top; (9) golden smoky chestnut velouté, rich creamy soup with crisp diced pork belly and pearl onions at center, deep ivory bowl.
Tasteful restrained modern European gastronomy. Make each centered photo read immediately when viewed as a 100-pixel square. Maintain a visually coherent series.
```

### 新加坡风味品鉴

[corn](V2/images/menu-corn.jpg) · [duck-bun](V2/images/menu-duck-bun.jpg) · [tartare](V2/images/menu-tartare.jpg) · [turnip](V2/images/menu-turnip.jpg) · [amberjack](V2/images/menu-amberjack.jpg) · [snow-crab](V2/images/menu-snow-crab.jpg) · [ragout](V2/images/menu-ragout.jpg) · [laksa](V2/images/menu-laksa.jpg) · [chicken-rice](V2/images/menu-chicken-rice.jpg)

```text
One square photographic texture atlas for a Singapore cookbook. EXACTLY 9 EQUALLY SIZED independent square photos, edge to edge, strict regular grid with 3 columns and 3 rows. No margins, no grid lines, no gutters, no text or writing at all. Every cell is an artistic macro food shot with a different subject centered within that cell, food fills 70% of the frame. Michelin-style creative modern Singapore cuisine, evocative and appetizing, sophisticated plating, rich saturated natural color, restrained table styling, soft warm lateral light from a window, naturalistic shadows, tactile details, lively contrast, charcoal, ivory and pale jade porcelain. Everything looks real. No hands or utensils.
TOP ROW from LEFT: (1) a refined golden sweetcorn dashi with individual yellow corn kernels rising through a little white miso foam in a porcelain bowl, black background, (2) a single small golden-brown duck floss bun with red apple quince jelly on a beautiful hand-thrown plate, (3) raw finely chopped red wagyu steak tartare with one slender crispy golden ridged churro on a dark plate.
MIDDLE ROW from LEFT: (4) a nest of bright white Japanese baby turnip ribbons with one halved dark amber preserved quail egg, (5) arranged slices of pearl-white, silver-skinned amberjack raw fish sashimi with a small mound of glistening black caviar and a few drops of lime-green oil, (6) flaked snowy crab meat piled on vivid green sweet peas with a small crimson cooked crab leg on top on a shallow elegant plate.
BOTTOM ROW from LEFT: (7) a small perfectly coiled nest of fine golden egg noodles with glossy braised pork ragout, (8) ONE succulent orange langoustine tail in rich coral assam laksa soup, with a few bright herbs, lovely contrast, (9) gourmet claypot chicken rice, juicy poached chicken slices on fragrant rice in a dark earthenware Japanese donabe with scallion oil.
These are nine different editorial photos with their edges touching, clean exact 3x3 grid. No repetition, no generic green sprigs on every plate.
```

### 奶酪、甜点与餐厅代表菜

[scallop](V2/images/menu-scallop.jpg) · [cheese](V2/images/menu-cheese.jpg) · [meurette](V2/images/menu-meurette.jpg) · [lychee](V2/images/menu-lychee.jpg) · [artichoke](V2/images/menu-artichoke.jpg) · [toast](V2/images/menu-toast.jpg) · [chai](V2/images/menu-chai.jpg) · [rosemary](V2/images/menu-rosemary.jpg) · [beetroot](V2/images/menu-beetroot.jpg)

```text
ONE SQUARE 3-by-3 full-bleed photographic contact sheet for a contemporary fine-dining cookbook. EXACTLY nine independent macro food photographs. They touch at the edges without any borders or gaps, each square the same size. Place hard transitions at exactly one third and two thirds of the image height and width. Absolutely NO TEXT, words, symbols, hands, people, collages inside individual cells or decorative elements on the edges. Keep each photographed food in the very center of its individual tile, filling 70%. Rich sumptuous photographic images, natural soft side lit chiaroscuro, striking texture, a mix of ivory porcelain and darker hand thrown ceramics, true-to-life details, gentle speculars, shallow depth, no overprocessing. Each dish has a unique composition. Elegant minimal gastronomy in Singapore, shot by a food photographer. Strict order LEFT to RIGHT:
Row one: 1. golden caramelized scallops in a pale creamy wine sauce, no caviar. 2. A wheel of soft warm baked Mont d'Or cheese served with its wooden case, a little browned, molten center visible. 3. one luxurious miniature poached egg with runny orange yolk on burgundy wine and black truffle sauce.
Row two: 4. deconstructed dessert of fresh red Japanese strawberries with translucent whole white peeled lychees in a frosted glass bowl. 5. tender roasted Jerusalem artichoke tubers with black truffle shavings and a little artichoke puree. 6. bite-size pale green pandan kaya toast sandwich, crisp golden square toast, a neat layer of green coconut custard between it, Singapore-inspired petit four.
Row three: 7. Rich Singapore masala chai tarik tea with silky tan foam in a clear glass, dark background. 8. A single delicate white eggshell nestled in fresh rosemary sprigs and smoke with silky yolk visible, on a porcelain egg cup, dramatic. 9. Fine-dining vegetarian dish of intensely purple-red beetroot florets and translucent radish ribbons in a small garden with delicate fresh green leaves, no meat, artful.
No text, no numbering or watermarks.
```

### 娘惹单点菜

[bakwan](V2/images/menu-bakwan.jpg) · [ngoh-hiang](V2/images/menu-ngoh-hiang.jpg) · [pork-satay](V2/images/menu-pork-satay.jpg) · [winged-bean](V2/images/menu-winged-bean.jpg) · [chap-chye](V2/images/menu-chap-chye.jpg) · [mum-curry](V2/images/menu-mum-curry.jpg) · [rib-rendang](V2/images/menu-rib-rendang.jpg) · [buah-pork](V2/images/menu-buah-pork.jpg) · [crab-curry](V2/images/menu-crab-curry.jpg) · [assam-fish](V2/images/menu-assam-fish.jpg) · [four-kings](V2/images/menu-four-kings.jpg) · [cincalok](V2/images/menu-cincalok.jpg) · [sotong](V2/images/menu-sotong.jpg) · [buah-rice](V2/images/menu-buah-rice.jpg) · [petai](V2/images/menu-petai.jpg) · [grilled-fish](V2/images/menu-grilled-fish.jpg)

```text
Create a single high-end cookbook CONTACT SHEET photo grid. One SQUARE image, exactly FOUR COLUMNS and FOUR ROWS, sixteen independent photographs of different Peranakan dishes in Singapore. Each cell is an identical 1:1 square with one centered dish. Pin vertical and horizontal boundaries at exactly 25%, 50%, 75% of the square canvas; zero spacing, no borders, no margins, no labels, no text, no writing or hands. Food fills most of each cell. Intimate three-quarter overhead macro editorial food photography, honest colors, soft warm window light, colorful Peranakan porcelain and Asian bowls on dark wooden tables, delicate clean garnishes. Each square is a standalone closeup. Real recipes and real food textures, not CGI. Strict row-major order:
ROW 1: [1] Bakwan Kepiting soup, a few pork and crab meatballs with thin bamboo shoot strips in clear broth; [2] sliced deep golden fried Peranakan ngoh hiang rolls, the wrinkled bean-curd skins sliced to show minced pork and water chestnut; [3] Four bamboo skewers of chargrilled pork neck satay, black charmarks, peanut sauce; [4] bright green four-winged bean salad cut into thin distinctive frilly 4-pointed star cross-sections, chili rings, shallot.
ROW 2: [1] chap chye braised cabbage with black wood ear fungus, carrots and glass noodles; [2] Singapore chicken curry, bone-in chicken pieces in rich orange curry sauce; [3] chunks of dark caramelised beef short rib rendang in thick grainy coconut spices; [4] braised pork pieces and large glossy almost-black buah keluak nuts in deep dark brown stew in a blue bowl.
ROW 3: [1] bright orange fresh Singapore blue swimmer crab curry with a crimson-spotted crab claw resting on golden yellow coconut curry; [2] assam pedas, white fish steaks in spicy red-orange tamarind broth with okra; [3] sambal fried green beans, brinjal, ladyfingers and petai; [4] fluffy yellow shrimp-paste omelette with shallots and red chile slices.
ROW 4: [1] grilled squid scored and sliced in tamarind glaze; [2] very dark buah keluak fried rice, individual black grains and chili, herbs; [3] prawns with bright green broad flat petai beans and red sambal chili; [4] ikan bakar, whole chargrilled fish on a banana leaf with a spoonful of red sambal and lime.
All four rows and columns are equally sized. No duplicates. No words.
```

### 炭烤、粤菜和米饭

[sanger](V2/images/menu-sanger.jpg) · [king-crab](V2/images/menu-king-crab.jpg) · [leek](V2/images/menu-leek.jpg) · [fish-maw](V2/images/menu-fish-maw.jpg) · [grouper](V2/images/menu-grouper.jpg) · [abalone](V2/images/menu-abalone.jpg) · [lobster-noodles](V2/images/menu-lobster-noodles.jpg) · [jasmine](V2/images/menu-jasmine.jpg) · [brown-rice](V2/images/menu-brown-rice.jpg)

```text
Create ONE SQUARE 3 by 3 food photo contact sheet for a premium restaurant app in Singapore. Nine separate independent square food photographs. Exact 3 equal columns x 3 equal rows TOUCHING on the edges, grid cuts at thirds. No captions, no grid lines, no gaps. Each photo looks like an editorial shot in a professional Singapore food magazine. Beautifully balanced soft natural side light, warm but clean, deep shadows, real succulent textures, an intimate closeup with the dish exactly in the middle of its own tile, cropped plate edges, shallow depth of field and the main subject in focus, dark natural tabletops and contrasting ceramic ware. No people, no hands, no text at all. Important exact subjects, left to right:
Row 1: (1) smoky pulled pork sanger, a glossy round brioche burger bun overflowing with shredded barbecue pork and a little slaw, viewed from a slightly low angle, (2) a bright red Norwegian king crab leg split lengthways exposing a generous column of white crab meat glistening in garlic brown butter, (3) thick whole charred leeks sliced lengthwise, dark charred edges with bright green and white interiors, crunchy chopped hazelnuts and browned butter.
Row 2: (1) pale golden double-boiled Cantonese fish bone soup with pieces of light golden porous fish maw and a few red goji berries in a delicate jade porcelain bowl, (2) refined Cantonese steamed grouper fillet glistening white fish topped with dark chopped preserved Chinese olive greens and green scallion threads on hand painted porcelain, (3) elegant golden-brown braised whole abalone with one mushroom in glossy rich sauce on baby bok choy.
Row 3: (1) fine white Chinese fish noodles and a few silky pink pieces of Canadian lobster meat in a delicate clear golden broth in a jade bowl, (2) a small bowl of steamed white jasmine rice close-up with individual glossy grains and no garnish, (3) a contrasting small ceramic bowl of steamed brown rice with distinct brown grains and no garnish.
Keep all the nine photographic tiles exactly the same dimensions, a regular 3x3 mosaic.
```

### 萨巴雍蘑菇茶

[mushroom-tea](V2/images/menu-mushroom-tea.jpg)

```text
A single gorgeous square editorial photograph of mushroom tea with sabayon, a fine dining dish, as a culinary illustration. One thin, transparent small cylindrical glass teacup with a clear loop handle, holding a tiny portion of rich translucent dark amber wild mushroom consommé. On top a generous separate layer of the lightest ivory egg sabayon foam, garnished with three very thin fresh brown mushroom slices and two tiny chervil leaves. The clear amber broth must be visible through the side wall. The glass sits on a small bone-white porcelain saucer, dark walnut table underneath. Warm diffused morning window light from the rear left catches tiny bubbles and highlights on the glass rim, rich but quiet tonality, dark warm background falling out of focus. Shot slightly above table level from a three-quarter angle with an 85mm macro lens. Cup fully centered in the square, about 80 percent of picture width. Realistic, contemporary Singapore French fine dining. No text, people, cutlery, menus, marks, letters or UI.
```
