/**
 * Wave 21 新地图资产清单（map-assets2/manifest.json 同步，26 条）。
 * map_world_satellite 完整卫星大图 / map_district2_<区> 近景 / place2_map_<模板> 等距图。
 */
import type { MapAssetManifestEntry } from "./mapAssetManifest.ts";

export const MAP_ASSET_MANIFEST2: Record<string, MapAssetManifestEntry> = {
  "map_district2_anping": {"key": "map_district2_anping", "version": 1, "sha256": "55710c3589429911a769e63a307ae3f6a7827fc9a4af2830655ece4e5631cba2", "width": 1600, "height": 1600, "bytes": 684652, "mime": "image/webp", "source": "relay"},
  "map_district2_binjiang": {"key": "map_district2_binjiang", "version": 1, "sha256": "de2d87ab0572ce4218ccfa4c45e7b4b73aa51e35f7ca0678587dabf239eeeac0", "width": 1600, "height": 1600, "bytes": 685130, "mime": "image/webp", "source": "relay"},
  "map_district2_downtown": {"key": "map_district2_downtown", "version": 1, "sha256": "99280af0b8dd50c541278f9862b323fd12833ab8add6647624004d95edfcaf92", "width": 1600, "height": 1600, "bytes": 709770, "mime": "image/webp", "source": "relay"},
  "map_district2_linjiangtown": {"key": "map_district2_linjiangtown", "version": 1, "sha256": "8a92a18b2df1ad39d1340cc9efb8db9da1ca00707baab14666f1698b4525c28a", "width": 1600, "height": 1600, "bytes": 624774, "mime": "image/webp", "source": "relay"},
  "map_district2_liuxi": {"key": "map_district2_liuxi", "version": 1, "sha256": "7c87fee6716c72b52ef89c81b3771b14c459d6ecf030410cdcd37ce59af81407", "width": 1600, "height": 1600, "bytes": 585090, "mime": "image/webp", "source": "relay"},
  "map_district2_oldtown": {"key": "map_district2_oldtown", "version": 1, "sha256": "5fcb0d6ba7095411a7ba55508559b93977603bbbe497b69e6bf2e91a109b7091", "width": 1600, "height": 1600, "bytes": 678068, "mime": "image/webp", "source": "relay"},
  "map_district2_university": {"key": "map_district2_university", "version": 1, "sha256": "25c090ea96cb8595b38258777bdb78e415282be589bdfb4c0d5d05110f02d52c", "width": 1600, "height": 1600, "bytes": 687876, "mime": "image/webp", "source": "relay"},
  "map_world_satellite": {"key": "map_world_satellite", "version": 1, "sha256": "de4d04626d7245ea3c33106bf537df2bbb436ad38ab59ceada796a3a431372c2", "width": 2048, "height": 2048, "bytes": 938958, "mime": "image/webp", "source": "relay"},
  "place2_map_building": {"key": "place2_map_building", "version": 1, "sha256": "063500f497701131f9a5401b23e36e95ebc949764a98291d04355703478f42bf", "width": 1024, "height": 1024, "bytes": 287046, "mime": "image/webp", "source": "muse"},
  "place2_map_campus": {"key": "place2_map_campus", "version": 1, "sha256": "d831957984916955d23ff03d40f59fc92bf183a790e998f0363ec2302f6c9b01", "width": 1024, "height": 1024, "bytes": 321214, "mime": "image/webp", "source": "muse"},
  "place2_map_commercial_street": {"key": "place2_map_commercial_street", "version": 1, "sha256": "d37c590f030f822494f46397aec2baca061dac25cdcaab102c742c1e10a3c909", "width": 1024, "height": 1024, "bytes": 335064, "mime": "image/webp", "source": "muse"},
  "place2_map_compound_county": {"key": "place2_map_compound_county", "version": 1, "sha256": "a97b26b6de8dcf2964590c17a345485c1f939a66098b98774365042fb765d79b", "width": 1024, "height": 1024, "bytes": 328704, "mime": "image/webp", "source": "muse"},
  "place2_map_compound_luxury": {"key": "place2_map_compound_luxury", "version": 1, "sha256": "eeb269c12a83eac0f880bf2a3f1eb5f766fa4c92464eb84ba8e6adb21db87cee", "width": 1024, "height": 1024, "bytes": 323922, "mime": "image/webp", "source": "muse"},
  "place2_map_compound_modern": {"key": "place2_map_compound_modern", "version": 1, "sha256": "844c2fcebfc23a485fcda6289058f04841562988bd2b658a405621312244b8d2", "width": 1024, "height": 1024, "bytes": 314136, "mime": "image/webp", "source": "muse"},
  "place2_map_compound_old": {"key": "place2_map_compound_old", "version": 1, "sha256": "35ea621494c787cf7f4d3c28f94c76f63e4f33dd68cf5ce7aeea0695c897c08e", "width": 1024, "height": 1024, "bytes": 346838, "mime": "image/webp", "source": "muse"},
  "place2_map_compound_township": {"key": "place2_map_compound_township", "version": 1, "sha256": "59e7c2bc8002ecbc92d0cdaab31b576179993059ea98108feb0968461031cea6", "width": 1024, "height": 1024, "bytes": 366312, "mime": "image/webp", "source": "muse"},
  "place2_map_compound_village": {"key": "place2_map_compound_village", "version": 1, "sha256": "cf6790882eb1e8ba6151c8d6e9eba5266567d1db127123caead3c6e88d9a1f10", "width": 1024, "height": 1024, "bytes": 387534, "mime": "image/webp", "source": "muse"},
  "place2_map_factory": {"key": "place2_map_factory", "version": 1, "sha256": "54fb372dfcbc34b99734521b0e959e3cd00ae9c986f1e9d1cf08f646f533f215", "width": 1024, "height": 1024, "bytes": 258786, "mime": "image/webp", "source": "muse"},
  "place2_map_floor": {"key": "place2_map_floor", "version": 1, "sha256": "2c34e78abb53e3c4b25faa51dfc0f67b3047a04ebd7812a427ae4eaf93dc0a1d", "width": 1024, "height": 1024, "bytes": 128536, "mime": "image/webp", "source": "muse"},
  "place2_map_gov": {"key": "place2_map_gov", "version": 1, "sha256": "cd6edbf13bf6de31e7edc6906c926ca3340fb8440c4b183630b07673acd8ce17", "width": 1024, "height": 1024, "bytes": 323790, "mime": "image/webp", "source": "muse"},
  "place2_map_hospital": {"key": "place2_map_hospital", "version": 1, "sha256": "ab0809d4aba164d62fad379a87758acb93be7329f0fa1e42bc4c633c85f43461", "width": 1024, "height": 1024, "bytes": 308368, "mime": "image/webp", "source": "muse"},
  "place2_map_mall": {"key": "place2_map_mall", "version": 1, "sha256": "18e883c8258c3d8e9c630a43afe9f575daad075df1d5402c7a85498f5f8008c3", "width": 1024, "height": 1024, "bytes": 313276, "mime": "image/webp", "source": "muse"},
  "place2_map_office": {"key": "place2_map_office", "version": 1, "sha256": "c1c736cd5aa49ca80170e02206955145bb815d96153ff506589ba767c65bb287", "width": 1024, "height": 1024, "bytes": 352964, "mime": "image/webp", "source": "muse"},
  "place2_map_park": {"key": "place2_map_park", "version": 1, "sha256": "1344792dcc9214ef63b1bf4f8bf9594d024f34eb5601d3a153244075e567e39e", "width": 1024, "height": 1024, "bytes": 319374, "mime": "image/webp", "source": "muse"},
  "place2_map_rural": {"key": "place2_map_rural", "version": 1, "sha256": "51913d4331440721eca1611515dd6f01ae10a081727e7db53d5939fe3ab6ac06", "width": 1024, "height": 1024, "bytes": 362600, "mime": "image/webp", "source": "muse"},
  "place2_map_school": {"key": "place2_map_school", "version": 1, "sha256": "97de56d4aab9c651fa8c66719275b31b25414c93e0144d65a86cc732c4e0d421", "width": 1024, "height": 1024, "bytes": 328520, "mime": "image/webp", "source": "muse"},
};
