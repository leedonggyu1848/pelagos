# PELAGOS 이미지 제작 기록

내장 imagegen 도구로 원화를 생성했습니다. 생물 이미지는 도감과 장면 선택 버튼, 표본실의 비교 화면에 사용합니다. 환경 이미지는 원거리 배경에 사용합니다. `public/art/`에 저장한 WebP 파일은 `npm run build`로 단독 실행 파일에 포함됩니다.

생물의 형태와 관절은 코드에서 입체 메시로 만들었습니다. `src/models/material.js`에서 각 원화의 피부, 갑각 또는 외투막 일부를 지정해 해상도별 색의 차이로 미세한 무늬를 추출합니다. 이 무늬를 모델 자체의 좌표에 따라 배치하고 표면 굴곡과 색 변화에 반영합니다. 측면, 배와 등은 어디서 보아도 조명과 시점에 따라 다시 렌더링됩니다. 원화는 가상의 복원 그림이며 고생물의 연조직과 색에는 추정이 들어 있습니다.

## cambrian

cambrian.webp

A breathtaking ultra realistic underwater nature documentary landscape plate, cinematic 16:9 wide view 2048x1152. Looking horizontally across a mysterious CAMBRIAN shallow ocean valley. Clear luminous rich ocean teal cyan water in upper center fading to moody deep petrol blue at sides, rippled underside of water surface visible at very top center with stunning slanting volumetric beams of sunlight from upper center-right downwards towards lower left illuminating a hazy deep expanse of empty water. The whole middle and upper 68% is wide open water, reserved for swimming creatures added later. Far receding underwater rock ridges silhouetted in atmospheric blue haze along lower third. Bottom edge and lower corners beautifully detailed dark rocky reef with dense waving tiny fronds and groups of unusual prehistoric orange rust and golden ochre tubular vase sponges, delicate feather-like sessile organisms and dark olive algae, lit on their rims, balanced asymmetry, sand channel through center with dappled light caustics. Strong depth, natural photographic color grading and spectacular contrast, like high end natural history photography. NO animals swimming, no fish, no bubbles, no text, no people, no UI. No sky above water.

## anomalocaris

anomalocaris.webp

A single entire Anomalocaris canadensis, extraordinarily lifelike 3D paleo reconstruction for a premium natural history museum. Isolated transparent background wide landscape image, swimming horizontally towards RIGHT, dynamic three quarter side view from slightly above with the large head closer to the viewer at right and tail curving away towards upper left. Long streamlined shrimp-like Cambrian radiodont, two large glossy black compound eyes on short stout stalks, two unmistakable large segmented spiny curved grasping frontal appendages curling down then inward like elephant trunks with spikes on inside, a row of 12 pairs of broad overlapping graceful paddle-shaped swimming flaps on sides, tapering to three paired tail blades. Stunning textured burnt sienna copper orange dorsal shell with repeating dark brown tiger bands, small cream spots, amber translucent edges, pale belly. Sculptural dramatic underwater lighting from above, bright cyan rim highlights along top silhouette, deep cool shadows underneath, realistic macro photography with exquisite surface detail. No scenery, no water particles, no other objects, no text, no legs or antennae. Whole animal fits in frame, tight crop.

## early

trilobite, opabinia, pikaia, marrella, ortho, saca.webp

Transparent PNG sprite atlas, landscape 3:2, precise grid of 2 columns and 3 rows. SIX isolated full body specimens of living marine creatures in horizontal side profile facing RIGHT, one centered in each of six equal cells, clear transparent gutters separating each row and column, no overlap anywhere. Each whole specimen scaled to fit within its own cell with padding. Museum grade hyper realistic nature documentary 3D rendering, exceptional detail and lifelike textures. Dramatic cool cyan rim lighting on top from overhead, dark shadows below. No background, text, grid lines, labels, water, shadow on ground or other objects. Top left: copper bronze trilobite with two long antennae in oblique dorsal view. Top right: Opabinia with five eyes and long proboscis, blue grey segmented flaps and amber fins. Middle left: Pikaia, translucent silvery slender lancelet with visible chevron muscle segments and flowing fin. Middle right: Marrella, delicate shrimp-like arthropod with long swept back spiny thorn head, red antennae. Lower left: Orthoceras with long tapered cream and rust striped straight cone shell trailing to left, short curling squid arms at right. Lower right: Sacabambaspis armored prehistoric fish with flattened armored round head and narrow tail.

## late

dunkleo, shark, bothrio, ammonite, conodont.webp

Transparent PNG sprite atlas, landscape 3:2, precise grid of 2 columns and 3 rows. SIX isolated full body specimens of living marine creatures in horizontal side profile facing RIGHT, one centered in each of six equal cells, clear transparent gutters separating each row and column, no overlap anywhere. Each whole specimen scaled to fit within its own cell with padding. Museum grade hyper realistic nature documentary 3D rendering, exceptional detail and lifelike textures. Dramatic cool cyan rim lighting on top from overhead, dark shadows below. No background, text, grid lines, labels, water, shadow on ground or other objects. Upper left: Dunkleosteus powerful grey armored Devonian fish with bony plates and open razor jaws, broad head. Upper right: Cladoselache streamlined early shark with striped bluish back. Middle left: Bothriolepis bottom dwelling ancient armored small fish with armored wing-like arms extending back. Middle right: a small golden striped coiled ammonoid with tentacles. Bottom left: sea scorpion Eurypterus dark wine brown armoured with paddle shaped legs and tail spike, oblique dorsal perspective. Bottom right: a primitive jawless ancient conodont like a tiny long eel silver with a narrow fin.

## deep

angler, lantern, viper, shrimp, dumbo, isopod.webp

Transparent PNG sprite atlas, landscape 3:2, precise grid of 2 columns and 3 rows. SIX isolated full body specimens of living marine creatures in horizontal side profile facing RIGHT, one centered in each of six equal cells, clear transparent gutters separating each row and column, no overlap anywhere. Each whole specimen scaled to fit within its own cell with padding. Museum grade hyper realistic nature documentary 3D rendering, exceptional detail and lifelike textures. Dramatic cool cyan rim lighting on top from overhead, dark shadows below. No background, text, grid lines, labels, water, shadow on ground or other objects. Top left: terrifying female black seadevil anglerfish with luminous pearl lure extended over jagged teeth. Top right: silver lanternfish with rows of bright cyan photophores and large eye. Middle left: sleek slender black viperfish with huge fangs and cyan dots. Middle right: red deep sea shrimp with long antennae. Bottom left: a cute pale pink dumbo octopus with ear fins and spreading webbed arms. Bottom right: giant isopod, pearl lavender chunky pillbug with segmented armor and short legs, oblique side view.

## reef

reef.webp

16:9 ultra-wide photo. A stunning Devonian coral reef in a prehistoric tropical ocean seen from underwater near sea floor, looking across open water. Turquoise blue-green water with golden angled sun rays pouring in from upper left. Rugose horn corals and tabulate honeycomb corals and dramatic huge tall crinoid meadows on a reef wall on the far RIGHT and low pale sand and rocks on bottom edge with a few orange red sea lilies, distant rocky outcrops, hazy underwater mountains. Wide empty water in center and left. Rich almost black shadows, rich jewel colors, naturalistic high contrast, National Geographic documentary macro photograph. No swimming creatures, fish, bubbles, text or sky.

## abyss

abyss.webp

16:9 widescreen, cinematic photorealistic deep ocean abyssal environment, 2500 meters below sea level, no visible surface. Magical mysterious ultra dark navy blue water fading to almost black at edges, subtle hazy glow of distant diffused blue submersible light in upper center, layers of vast underwater basalt canyon receding into blue black mist in bottom third, rugged rocks in lower left and lower right foreground with delicate small white sea lilies and a few little cold water pink fan corals clinging to them rim lit with electric blue, suspended sparse marine snow specks. Middle 70% frame is empty dark indigo open water. High contrast, photographic, premium nature documentary. No fish, swimming animals, submarines, bubbles, text or UI.

## jellies

comb, crown, vampire.webp

Transparent PNG sprite atlas, very wide 3:1 panoramic landscape, ONE row of THREE separate deep sea animals, one per equal square cell. Three complete specimens separated with large empty transparent gutters. Lifelike detailed 3D marine biology reconstruction. Left third: one deep ruby scarlet translucent bloody belly comb jelly Lampocteis, plump pear of glass with rainbow iridescent longitudinal rows of tiny glowing cilia, no tentacles. Center third: red-orange Atolla crown jellyfish crimson flattish domed round red bell, cog wheel rim, many fine reddish tentacles radiating down from bell, one longer curved trailing tentacle. Right third: dark burgundy vampire squid with glowing blue eye, small paired rounded fins at the top of its head and eight arms connected by a cloak-like web with pale spines, fluttering downward. Dramatic bright cyan highlights from upper right, scientific photographic detail. NO background, no text, no grid lines, no other objects or bubbles, silhouettes fully contained and spaced apart.

## 확장 도감

아래 그림도 내장 imagegen으로 생성했습니다. 세 종을 한 판에 그린 그림에는 공통으로 다음 문단을 먼저 입력했습니다. 각 그림을 잘라 투명한 WebP로 저장했습니다. 한 장씩 만든 환경 배경에는 공통 문단이 붙지 않습니다. 파일 위치는 모두 `public/art/`입니다.

Scientific-educational natural history plate. Portrait canvas 1024 by 1536. Three distinct living marine species, one centered in each of three equally tall horizontal bands, as isolated scientific cutouts on a fully transparent background. All heads point right, side-on with a slight three-quarter tilt to show dimensional form and paired structures. Each specimen is fully inside its own band with clear transparent margins on every side. The vertical centers are 17%, 50%, 83%, respectively. True-to-life, super detailed natural history museum reconstruction, like an underwater macro photograph shot with a softbox above left. Wet tissues, biologically plausible fine surface texture, individual details sharp, convincing dimensional lighting, no cast shadow. No lettering, grid lines, labels, rock, water, scenery, frame or scale bars. Precisely three individual cutouts.

### origins

hallucigenia.webp, wiwaxia.webp, aegirocassis.webp

Top band — Hallucigenia sparsa, long slender pink cinnamon velvet worm on thin clawed lobopod walking legs; seven PAIRS of extremely prominent rigid curved ivory spines pointing upward from the back. A long unarmoured neck ending at right with a very small blunt head and two tiny dark eyes and three pairs of soft thin appendages beneath the neck. Middle band — Wiwaxia corrugata, small Cambrian mollusc-like thick oval slug with a smooth flat sole, thick armor of overlapping blue-green bronze ridged leaf-shaped scales, two parallel rows of about eight exceptionally long dark blade-like spines sweeping up and backward on its back. Seen slightly from above. Bottom band — Aegirocassis, large Ordovician filter-feeding radiodont with an elongated, flat streamlined shield over the head, no jaws or teeth. Muted petrol blue-green, pale golden spotted bands along the segmented trunk, paired rows of overlapping broad oar-like lateral swimming flaps. Show the characteristic two dense sieve-like appendages of long, fine golden comb bristles hanging below the front of its head like two fine brushes.

### silurian

eurypterus.webp, birkenia.webp, loganellia.webp

Silurian life reconstructions from fossils. TOP: Eurypterus remipes, prehistoric sea scorpion, viewed obliquely from above. Head on right, tail on left. Broad rounded horseshoe-shaped head shield with two raised black kidney-shaped compound eyes, four short spiny pairs of legs, one pair of broad flattened segmented swimming paddles swept back, a flattened twelve segment tapering abdomen ending in a straight slim pointed telson. Hard burnished amber chestnut chitin, fine tubercles and dark stripes. Straight, low, horizontal, no raised tail, no giant pincers. MIDDLE: Birkenia elegans. Slim, small primitive silvery jawless anaspid fish with diagonally articulated long dark bronze edged scale bands, a round tiny mouth in a blunt small head, a dark bead eye and a row of eight gill holes. No big fins, just a small triangular anal fin, tiny dorsal spikes and a forked fin with the much longer tail lobe pointing DISTINCTLY downwards. BOTTOM: Loganellia scotica, ancient small jawless thelodont with a very broad blunt flat rounded head, small widely spaced eyes and wing-like angular pectoral flaps, viewed obliquely from above. Speckled dusky olive sharkskin with a sandy belly, lean trunk tapering to a forked, unequal tail with longer lower lobe. Soft tiny fins. No leg, no teeth.

### silurian-lagoon

lagoon.webp

A horizontal photographic underwater nature documentary plate, 16:9 frame. A wide empty SILURIAN lagoon as seen through water at eye level just above the seabed. The camera is below the waves. Early morning, calm green-jade water grading to luminous pale turquoise and honey gold sunlight up at the top, silver undulating underside of the surface and diagonal shafts of light visible. A broad shallow sandy plain with sinuous ripples and caustics below, limestone ledges carpeted with low lumpy grey-green stromatoporoid mounds and sparse small delicate crinoids in the lower far corners. A shallow meandering channel forks toward the center under angular eroded flat shelves of limestone, blue-green ridges receding into distant haze. Keep middle 65% genuinely clear water, no foreground object, all features are at least 10 m away, in the bottom quarter of the image. Subtle suspended particles. Moody silty water, natural surface light, rich reef detail and a surprisingly convincing sense of depth and space. Realistic optics, premium natural history underwater photography, uninhabited. No modern plants or swimming animals, no fish, no boats, no sky, no text or UI.

### devonian-reef

gogo-reef.webp

Horizontal underwater natural history photograph. Late Devonian ocean, submerged camera, 16:9 cinematic panorama, view halfway up toward an immense gap in a shallow tropical reef. A spacious turquoise-green basin glows under broad luminous diagonal shafts of warm amber light coming from high above, lid of rippling water barely visible at the very top. OPEN WATER filling all of the center to the top three quarters, light diffuse marine haze in the distance, tiny marine snow drifting near. In the distant LOWER LEFT AND RIGHT corners below the camera are spectacular rough cliffs of stacked pitted carbonate limestone, encrusted with rounded stromatoporoid domes, pale ochre and rusty pink tabulate corals and small horn-shaped rugose corals. Behind them a deeper green chasm descends between layers of dim, blue-grey, shadowed reef buttresses and ledges dissolving in blue haze. A still, empty, prehistoric ocean. Absolutely no fish or recognisable animals, divers, floating objects, modern plants, modern branching corals, surface scenery, typography, borders or illustrations. Premium realistic documentary photography, natural optical refraction and muted scientific colors, beautiful and atmospheric with an incredible sense of scale. Keep the central 75% of the whole field open jade water.

### carboniferous-crinoids

crinoids.webp

Horizontal realistic open-water nature documentary environment plate. Camera is submerged completely and looks horizontally through a CARBONIFEROUS marine sea full of crinoid meadows. The whole middle and upper 72% is empty water for future animals. Rich luminous marine blue water like sapphire, silver-white rays slanting from upper left, subtly rippled reflection at the very top, soft volumetric atmosphere, a few glinting specks in suspension. Rocky bottom descends gently into an open valley in the lower quarter, creamy limestone sand, skeletal shell grit and gently folded rocky outcrops. Edge of the distant meadow of living Carboniferous crinoids on the bottom against blue-green haze, asymmetrically distributed across the lower third. Long thin stems with many unfurling and branching feathery feeding arms. Golden ochre, rusty reds, dark purples, pale buttery cream, all subtle. Ultra fine crisp rich natural cinematic lighting, open beautiful composition, convincing underwater optics, deep atmospheric perspective. Not a jungle. No modern seaweed, no fish or other mobile animals, no boats or sky or human objects, no writing, no UI. 16:9 widescreen.

### carboniferous

stethacanthus.webp, belantsea.webp, canobius.webp

Carboniferous fish reconstructions. TOP: Male Stethacanthus, dark steel blue narrow slender primitive shark, pale cream underside, pointed heterocercal tail and wide swept triangular pectoral fins. Behind the head instead of a triangular first dorsal fin give it a vividly distinctive ANVIL-shaped fin like an ironing board, narrow at the base and broad and flat on top with rows of stiff tiny tooth-like black bristles all pointing upward. Matching small tooth patch on top of the snout, visible gill slits. MIDDLE: Belantsea montana, unusual deep-bodied compact leaf-shaped cartilaginous fish, small triangular tail, very large fleshy broad triangular paired pectoral fins, its whole high back bordered with a long low fleshy dorsal fin; short blunt muzzle, ivory beaklike cutting plate as if a parrot's beak in the mouth, round yellow eye. Warm copper rusty body with peacock-blue fine mottling and cream ribbed underside, rough velvety texture. BOTTOM: Canobius ramsayi, small silvery bronze streamlined Carboniferous ray-finned bony fish, overlapping neat diagonal rows of reflective diamond enamel scales, a small vertically suspended mouth in a rounded head, round black eye with gold iris, tiny amber fins with fine straight fin rays, thin caudal peduncle and an asymmetric deeply forked tail. All three viewed from side, facing to the right.

### late-paleozoic

gogonasus.webp, falcatus.webp, stenoconites.webp

TOP specimen: The Devonian lobe-finned fish Gogonasus, sleek and torpedo shaped with an elongated low head and rounded blunt snout, bony cranial plates, an oval spiracle high behind its small amber eye, dark moss green reticulated diamond scales with tan mottled saddles and an ivory ventral line. TWO short dorsal fins far back, fleshy lobed paired pectoral fins and dark round rayed fins. MIDDLE specimen: the tiny male Carboniferous shark Falcatus falcatus, slender steel-grey blue with silver underbelly, very large emerald-reflective eye, short rounded nose, triangular pectoral fins, slender upturned tail with a taller upper lobe. Its diagnostic thin sharp single dark saber-shaped spine grows out of its BACK just behind its head, curving FORWARD above the eye like a sickle with the point directed to the right. No horn on snout. BOTTOM specimen: Permian squidlike early coleoid Stenoconites. An exceptionally long slender, smooth conical russet mantle tapers to a delicate needle point to the LEFT, tiny pair of lateral fins on mantle, softly mottled red-brown chromatophores and a row of ivory markings, round glistening bluish silver eyes at RIGHT, a little exhalant siphon just below, and ten softly curling short tapering arms gathered in a loose short cone pointing right. A plausible in-life reconstruction, internal shell, no visible external shell, no modern squid tentacle clubs.

### permian-ramp

ramp.webp

Wide landscape photographic natural history environment, 16:9 horizontal frame. Camera fully submerged looking out across an endless early Permian outer shelf or ramp from the side of an eroded underwater terrace. The central 65 percent is pure empty dark cobalt blue water illuminated from above by two vast ethereal curtains of glacial cyan light, ocean surface out of sight. Very deep atmosphere, organic contrasting moving light, drifting tiny specks. Only the bottom quarter shows the landscape. Strong distinctive fractured sedimentary rock bands, flinty navy grey and muted umber, projecting in angular slab-like steps over an abyss on bottom LEFT, lower on the right, distant scarps disappear in luminous blue haze. Pale silty drifts of sediment and occasional small shell fragments, button sponges and a few small bryozoan fans along the rock terrace. Vast, austere, ageless and mysterious. Hyper realistic texture, cinema grade underwater optics, asymmetrical immersive composition. No fish, no mobile animals, no lush foliage or modern corals, no waves or sky or artificial objects. No text, frame or logo.

### permian

helicoprion.webp, janassa.webp, palaeoniscum.webp

Permian fish life reconstructions, natural colors. TOP: Helicoprion, a large streamlined deep-bodied ancient cartilaginous shark-like fish. Long snout, head right. Robust charcoal grey dorsal and countersunk frosty belly, faint smoky bands, broad swept pectorals, tall triangular dorsal and a strong crescent tail. Distinctive bulging semicircular chin in the lower jaw. Open mouth exposing a single curved row of triangular ivory teeth along the midline of its lower jaw. The coiled tooth whorl is concealed INSIDE the flesh of the lower jaw, without any external spiral or exposed circular saw. MIDDLE: Janassa bituminosa, ancient ray-like petalodont seen obliquely from above, head on right. A flattened chestnut skate-shaped body, wide lateral wings smoothly continuous around a rounded head, pair of small raised eyes, mottled fine cream and black camouflage, tail slender with two dorsal fins near the tip and a small leaf-like caudal fin, no sting. BOTTOM: Palaeoniscum freieslebeni, slim long bony ray-finned fish with a steep sloping diagonal gill cover, wide jaws and pointed snout, one round dark eye in a copper iris. Dark petrol green interlocking rows of bright rhombic ganoid scales along its sides, a single back fin set far to the rear, fine russet fin membranes and a prominently forked heterocercal tail where the upper lobe is longer than the lower one.

### pelagic-blue

sapphire.webp

An exceptionally realistic landscape wide-angle natural history photograph from a clear open-ocean ROV, 16:9 wide cinematic composition. The viewpoint is floating in empty blue water in the upper twilight zone with absolutely no sea floor, rocks, surface waves, horizon line or land visible anywhere. A deep, rich, expansive blue water column, velvety navy indigo in the bottom third gradating to a band of marine ultramarine then diffuse luminous azure in the top third. Gorgeous, restrained shafting light carries faintly from an off-centre broad silvery blue area of downwelling light, very high off frame to the right. Hints of broad long faint blue shafts dissolve in the distance. Delicate banks of minute backlit marine snow and almost invisible plankton curl into soft wispy blue currents, strongest along lower left, like realistic Tyndall scattering with irregular depth and scale. The middle of the frame is uncluttered saturated sapphire water, a calm and grand wall of blue. Truly dim, moody, scientific diving photography, subtle almost abstract gradient of blue with texture and volume. No bubbles. No fish or creatures of any form. No artificial extras, no spacecraft or vessel, no text, logo, border, frame, no black vignetting.

### upper-ocean

oarfish.webp, krill.webp, salp.webp

TOP: a giant oarfish, Regalecus glesne, a VERY long narrow iridescent silver ribbon fish, full profile stretched horizontally in one elegant shallow wave, narrow mirror-silver flattened body with faint uneven blue-black oblique blotches, long low scarlet continuous fine dorsal fin its entire length. Behind the blunt steep head with large dark round eye and small upturned mouth, the foremost scarlet rays are extraordinarily long, rising like six wispy trailing ribbons, with bright red paddle-tipped paired pelvic streamers behind the gills; tail tapers to a thread, no fork. MIDDLE: a single living adult Pacific krill Euphausia pacifica in side view. Translucent glassy pink segmented abdomen, long transparent antennae to the right, lobed tail fan left, conspicuous round black eyes, feathery orange feeding basket of fine bristly legs and exposed crimson gills, tiny blue photophores along the belly, detailed. BOTTOM: one colony of Salpa fusiformis, a softly curving single horizontal chain of eight clear glass gelatinous barrel-shaped tunicates closely interlocked in TWO staggered rows, peach-orange tiny visceral nucleus inside EACH barrel and fine translucent ivory transverse muscle bands. Show all eight lobes distinctly with thin translucent walls and faint icy blue reflections. No jellyfish tentacles or bubbles.

### filter-and-swimmers

neospirifer.webp, copepod.webp, tomopteris.webp

TOP: one living Permian Neospirifer, spiriferid brachiopod, in a slightly elevated symmetrical FRONT view of the opened shell. Wide triangular wings projecting left and right, long straight hinge line at the back, a pronounced central raised fold. Upper and lower convex shell valves are covered with many ribs grouped into bundles radiating from the posterior beak, ridges with bands in warm ochre, deep copper and pale ivory. Shell slightly gaping, with a glimpse of two cream lacy feeding structures inside, clean shell, no rock. MIDDLE: a translucent CALANOID COPEPOD Calanus pacificus, marine plankton seen through macro lens, a semitransparent pearl peach teardrop-shaped prosome with a reddish central lipid sac, six fine spindly swimming leg pairs, tiny articulated stalk tail forked into spreading setae, characteristic extraordinarily LONG SPLAYED threadlike orange segmented antennules nearly twice body length trailing left and curving back over the body, one single red median eye on blunt head pointing right. BOTTOM: Tomopteris, a GOSSAMER WORM suspended horizontally in a graceful S curve; very delicate glass-clear warm amber transparent ribbon-shaped segmented polychaete with two long flexible whiskers projecting right and many paired translucent SWIMMING PADDLES each side along its whole length, each paddle forked with two tiny leaf-shaped lobes and golden tips, narrow translucent body enclosing one slim scarlet intestine, narrowing to a fine tail at left. Dorsolateral view showing BOTH rows of paddles on the worm. Do not add text or numbers. Three separate specimens.

### twilight-fish

barreleye.webp, hatchet.webp, pelican.webp

TOP: Macropinna microstoma, the Pacific barreleye fish. Dark chocolate-black velvety spindle body and wide transparent gray fins with distinct rays. A large round transparent water-clear soft bubble hood perfectly continuous with the back occupies the upper third of the head. INSIDE this clear hood two tubular lime-green eyes pointing upwards side by side. Small dark slotted nostril on black face in front of dome, tiny mouth. No human features. MIDDLE: Argyropelecus hemigymnus, tiny silver deep-sea hatchetfish, STRICT side view, a deep highly compressed mirror silver bright belly body like an axe blade, with a narrow delicate short tail stalk extending to left, a very large round dark eye pointed upwards on the steep forehead to the right, upturned tiny mouth, high comb of spiny clear dorsal rays and a double row of tiny rounded blue-green photophores along the keel of its chest. Do not use freshwater hatchetfish anatomy. BOTTOM: Eurypharynx pelecanoides, the pelican eel in its characteristic partially open gape. Deep matte black skin, an enormous uninflated triangular jaw with pleated baggy dark red-black membranes underneath, small round eye above the hinge, tiny pectoral fins, the tapering eel body stretches left and ends in a very long gently curved S-shaped thin whip-like tail with a faint pink light at its very tip. No extra teeth or lure. Three separate complete cutouts on transparent background.

### lower-midwater

violet.webp

A wide photographic environmental background from a marine research ROV descending in empty ocean water nine hundred meters deep. Cinemascope landscape frame. Almost pitch dark inky violet blue water. Very subtle smooth dim indigo illumination almost imperceptible way above at top center. A plume of diffuse tiny organic particles drifts diagonally in a slightly lighter distant wisp with a few widely scattered distant bioluminescent plankton glowing pale cold blue pinpricks, not stars. Water is almost black in the lower 40% of the image. Full bleed undersea image, quiet and haunting. The entire view is open ocean without bottom surface, fish, animals, bubbles, sunbeams, terrain, rocks, hardware, ROV, markings or text. Restrained photographic grading, luminous field, extremely realistic.

### midnight-drifters

glass.webp, brotula.webp, phantom.webp

TOP: A single exquisite living glass squid Cranchiidae seen in lateral view. Its short pointed finned rear to left, elongated oval inflated transparent mantle enclosing a visible vertical narrow cigar-shaped bronze visceral sac and fine delicate gills, two outsized dark iridescent eyes and a short crown of intricately curled arms and two slightly longer clubbed tentacles curving right. Fine reddish pigment cells like tiny freckles in the glassy mantle. MIDDLE: one graceful pelagic brotula fish Thalassobathia pelagica in lateral view, long pale lilac-gray eel-like fish, rounded head and relatively small eye and downturned mouth, rounded pectoral fins, long unbroken narrow low translucent dorsal and anal fins joining the small tapering tail. BOTTOM: a single giant phantom jelly Stygiomedusa gigantea in HORIZONTAL swimming orientation, deep plum-red softly crinkled inflated dome-like bell pointing to the right, exactly FOUR very long, broad sheet-like burgundy velvet ribbons trailing away from the bell to the left, like four individual silk scarves billowing fluidly. No thin tentacles or strings. The entire jelly silhouette with the four ribbon arms fills the bottom band and all tips are included.

### vent-residents

kiwa.webp, pompeii.webp, scalyfoot.webp

TOP: Kiwa hirsuta, the WHITE YETI CRAB, with a small ivory squat lobster body, folded tail, 4 pairs of thin articulated walking legs, round pointed small rostrum and two extremely long thick arms tapering into slim pincers, fringed with long pale straw blonde hairy setae, viewed three quarters from a little above. Face toward right with both fluffy sleeved pincers extending forward toward the right.
MIDDLE: Alvinella pompejana, Pompeii worm, segmented soft copper polychaete worm just curling halfway out of an extremely short weathered dark gray parchment tube (tube at far left, worm to the right) with wild long pale gray bacterial filaments along back, stubby red leg-like ventral parapodia, and four unusually bright red branching gill plumes like curled miniature feathery red leaves around head at right. No eyes.
BOTTOM: Chrysomallon squamiferum, scaly-foot snail in profile from the left. Head tentacles extending right. Large rounded conical jet black lustrous iron sulphide shell with subtle concentric bands, its muscular foot underneath is covered in many rows of overlapping plate armor like shiny gunmetal black and dark bronze pangolin scales, a little golden brown fleshy detail visible by the head.

두 번째 단계에서 사용한 교정 지시입니다.

Make a very small scientific correction to the top specimen only. The animal at the top is a BLIND white yeti crab, Kiwa hirsuta. There should be NO black eyes, NO dark markings on its face. Replace the dark ball on the side of the top crab's head with a small smooth entirely WHITE ivory-colored bump at exactly that location. Leave all three species completely otherwise untouched, same positions, same fully transparent background.

### abyssal-plain

plain.webp

Landscape panoramic 3:2 immersive underwater photograph of true abyssal sea floor in the dark, at 3200 m depth in the Pacific as seen from a remotely operated vehicle by a cold soft underwater floodlight. The frame is 72 percent very dark, nearly black indigo navy water with extremely subtle amounts of fine suspended marine snow. The entire upper and middle parts are open empty dark blue-black water. In the lowest quarter across the width of the image the seafloor is visible at a distance, a cold grey undulating low sediment plain, with scattered small dark manganese nodules embedded in the mud and a few pale thin sponge stalks far in the distance. The horizon fades into opaque deep indigo fog. Completely empty centre used behind 3D animals. Flat subtle lighting low in frame. No skylight, no light rays whatsoever, no sun, no surface, no divers, no animals, no whale, no bones, no bubbles, no glowing specks, no text, no markings.

### anchored

platycrinites.webp, riftia.webp, osedax.webp

Each of these three sessile marine organisms should be depicted in the HORIZONTAL position, turned on its side, slender base far to the LEFT, fronds fanning out at the right. TOP band: a Carboniferous living Platycrinites sea lily laid on its side. Very slender long brown stem made of regularly twisting, jointed button-like discs running horizontally right from a branched holdfast at far left, ending at an amber articulated cup-shaped calyx. Out of this cup a beautiful full fan of fifteen to twenty long, feathery, fine pinnulated, curled golden ginger and honey arms reaches off to the RIGHT, delicately fringed like a feather star. MIDDLE band: one long giant vent tubeworm Riftia pachyptila placed horizontally, a single gently curved tapering ivory finely ridged tube with mineral stains and a pale fleshy collar, at the right end a short thick vivid red velvety gill plume like a dense gathered bouquet of dark crimson feathers. BOTTOM band: one magnified female Osedax bone worm in side view. A little greenish-yellow tangled mass of tiny branching roots at the far left, a short bulbous irregular fleshy pale yellow mass at the root crown, then a long skinny glistening translucent pearl white trunk reaching to the right, crowned with exactly four long slender tapering blood-red delicately pinnulated branchial palps, spreading to the RIGHT in an open fan, like four delicate scarlet feathers. Pure transparent background, include no substrate, no scenery.

### whale-visitors

grenadier.webp, hagfish.webp, seapig.webp

TOP: Abyssal grenadier Coryphaenoides armatus. Pale gray russet rough overlapping scales, a very large rounded head, huge reflective black eyes rimmed with bronze, blunt projecting rostrum over a small underslung folded mouth and SINGLE chin barbel. One very high pointed triangular first dorsal fin and second long low fin extending all the way to a thread-thin pointed tapering rat tail. Show the FULL tapering tail NO caudal fin. Body tapers very abruptly behind the head.
MIDDLE: A dark purple-black deep sea hagfish alive, Eptatretus sp., a soft smooth, slimy slender eel-shaped blind fish, wet skin, NO visible eyes, NO fins apart from a single continuous narrow pale finfold only on the tip of the tail. Make the tail turn with a slight S curve. Several short tentacles around the blunt head with one nostril at the front; small rows of lateral pores along the lower sides of the entire body. Tiny gill openings in one row behind the head.
BOTTOM: A sea pig Scotoplanes sp., a highly translucent pale pink sea cucumber with a plump elongated oval body and big pink stilt-like tube feet in seven PAIRS on the ventral edge, a few long gently curving dorsal tentacles, small ring of frilled mouth tentacles hanging down at the front. Pink internal organs faintly visible inside, wet dimensional translucent tissue, NO eyes, NO face, looks like the real animal.

### bottom-life

tripod.webp, kingcrab.webp, alicella.webp

TOP: True tripodfish Bathypterois grallator. A very skinny narrow pencil-shaped dark grey black fish with small rounded fins, tiny eye, broad slightly upturned mouth. Body situated across the TOP part of its own band. THREE very long, fine black and white stilt-like fin rays extend down beneath the body, one projecting obliquely back and down from the bottom tip of the tail fin, two projecting diagonally forward and down from paired ventral fins near the head, like a tripod. A few very long thin black forward-curving filament-like rays from the small pectoral fins. All three delicate supports extend fully within its band horizontally as well as vertically. Unlike any bird this is a real deep-sea tripod fish.
MIDDLE: Baby juvenile spiny deep water king crab, Neolithodes diomedeae. Slightly oblique from above, viewed diagonally, tiny dark bead-like eyes on stalks, two slim orange ivory pincers, small triangular carapace crowded with many long slender thorns, three pairs of long slender spiny legs, orange and ivory shell. Keep all legs in frame.
BOTTOM: The supergiant deep-sea amphipod Alicella gigantea, from the side. Creamy white translucent pearly curved and laterally compressed segmented body like a large pale sandhopper on its side. Tiny rudimentary barely visible eyes, 2 short pairs antennae, small head hidden by first segment; many doubled legs, including long bent legs trailing behind, small tail folds under abdomen with spiny terminal appendages. Subtle pink and peach amber undertones visible through the soft shell.

### trench-wall

trench.webp

Wide landscape film still, immersive photographic background behind a deep-sea ROV first-person simulation at 7000 m depth in a tectonic subduction trench. Authentic deep camera color. The top half and central half of the frame are an expanse of empty ink-black seawater, almost black with the faintest midnight petrol-blue mist of drifting fine suspended sediment. A dim extremely wide oblique beam of cool white artificial ROV light from behind the viewer only catches a little of the sides of two broken rough dark benthic rock walls far apart on either side in the distance. One wall with distinctive slanting bands of fractured basalt recedes from the far left towards a dark central vanishing point and the right rocky wall is much more distant, fading into darkness in the bottom right corner. Small slumps of featureless gray clay and a few rounded stones far below at the bottom edge. Vast dark foreground and middle totally open empty. Sober real expedition footage. No light from above, absolutely no surface, no sunlight or god rays, no caustics. No animals, glow, lava, bubbles, vehicles, lamps, hardware, people or lettering.

### hadal-fauna

snailfish.webp, hirondellea.webp, elpidia.webp

TOP: A living Mariana snailfish (Pseudoliparis swirei) perfectly seen in profile. Very pale translucent opalescent white and pinkish ivory scaleless skin like soft jelly, broad round blunt head with a tiny dark eye, closed small thin mouth, very large round fluttering gauze-like fan pectoral fin with an additional little lower lobe, visible red-pink gill cavity, tadpole shape tapering to a long thin flexible tail fringed above and below with low transparent continuous fins, hints of a delicate spine visible inside, no pelvic legs or antennae. MIDDLE: A pale straw yellow translucent hadal amphipod Hirondellea gigas, small eyeless scavenger without a rostrum, laterally flattened and arched like the letter C on its side with the back on top, smooth overlapping chitin plates, two pairs of slender forward-pointing antennae, thin jointed claws and seven pairs of walking legs, the last three pairs project backwards; tapered tail with several clear uropod prongs. BOTTOM: A deep trench sea cucumber Elpidia, stout elongated lozenge of translucent creamy mauve and blush flesh, rows of numerous tiny white bumps speckle it; several pairs of prominent tapered upward-pointing soft conical papillae on back. Four pairs of white tapering fleshy ambulacral feet underneath, tiny rosette of short cream tentacles around the downward-pointing mouth on right. No head no eyes. Please leave plenty of fully transparent space separating the three animals.
