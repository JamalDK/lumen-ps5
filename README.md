# Lumen — متصفح تلفاز لجهاز PS5 / PS5 Pro المعدّل

واجهة زجاجية بسيطة، حجب إعلانات صامت، يوتيوب بملء الشاشة، وتحميلات في الخلفية.

## كيف يعمل

محرك WebKit الخاص بنظام PS5 لا يسمح لتطبيقات homebrew بتضمينه، ومتصفح النظام لا يتيح حقن الحجب ولا تغيير أزرار اليد.
لذلك يبني Lumen فوق [ProsperoWeb](https://github.com/kvaps/ProsperoWeb): منفذ WebKit مفتوح مبني بـ ps5-payload-sdk.
رقم النسخة المثبّتة في `ENGINE_COMMIT`، وتعديلات Lumen عليها في `patches/`.

## الحالة

- **نجح:** تجميع كل كود Lumen بمترجم ps5-payload-sdk، و40 من 40 مجموعة اختبار، وتغليف `eboot.bin` وتوقيعه (بملف تجريبي).
- **جُرّب على حاسوب بمحرك WebKit:** الرئيسية، القائمة، حجب الإعلانات والنوافذ، التحميل.
- **جُرّب بمحاكاة فقط:** طبقات حجب إعلانات يوتيوب.
- **لم يُجرَّب:** الربط النهائي مع WebKit، ولا التشغيل على PS5 Pro، ولا موقع يوتيوب نفسه.

## شجرة الملفات

```
config.json            الألوان، الاختصارات، الحجب، التحميلات
CMakeLists.txt         الأهداف: check, preview, eboot
src/  include/lumen/   الإعدادات، سياسة النوافذ والتحميل، مدير التحميلات
ui/                    home.* الرئيسية، chrome.* القائمة، shared.* الألوان والأيقونات،
                       declutter.js اللافتات العائمة، youtube.js
assets/                filters-mini.txt، الأيقونة والخلفية، app.json
patches/               ربط ما سبق بالمحرك
scripts/               prepare, install-sdk, build-ps5, deploy
tests/                 اختبارات الوحدة
```

## البناء

يحتاج Ubuntu 24.04 (أو WSL2)، و4 أنوية، و16 GB ذاكرة، و10 GB على الأقل. بناء WebKit أول مرة يستغرق عدة ساعات، ثم يُعاد استخدامه.

```sh
sudo apt-get install -y --no-install-recommends clang-18 lld-18 llvm-18 cmake ninja-build ruby perl python3 \
  gperf unifdef pkg-config autoconf automake libtool bison flex wget unzip python3-pyelftools python3-venv \
  curl zip file zlib1g-dev g++ imagemagick librsvg2-bin nasm meson git lftp libcurl4-openssl-dev nodejs \
  libavformat-dev libavcodec-dev

scripts/install-sdk.sh                  # ps5-payload-sdk إلى /opt
cmake -S . -B build
cmake --build build --target check      # الاختبارات
cmake --build build --target eboot      # dist/
```

**بلا جهاز قوي (الأسهل):** ارفع المشروع إلى فرع `main` في مستودع GitHub. يبدأ البناء وحده، ويستمر على مرحلتين إن طال. حمّل `Lumen-title` من صفحة Actions وفُكّه حتى يصبح عندك `/data/homebrew/LUMN00001/eboot.bin`.

معاينة على الحاسوب (تحتاج `libgtk-4-dev libwebkitgtk-6.0-dev libsdl2-dev`): `cmake --build build --target preview`
الأزرار فيها: الأسهم، Enter = ✕، Esc = ○، F1 = △، `[` `]` = L1/R1، WASD = الأنالوج الأيسر.

## التثبيت

المطلوب على الجهاز بعد كل إقلاع، بهذا الترتيب: الجيلبريك، ومحمّل ELF على المنفذ 9021 (elfldr)، وkstuff، ثم ShadowMountPlus. وخادم FTP للنسخ.

على نظام 14.xx: استعمل `kstuff-14xx.elf` من kstuff-ng 1.06 أو أحدث (وليس `kstuff.elf`)، وShadowMountPlus 1.7 Beta 13a أو أحدث، ولا تشغّل etaHEN معهما.

| | العنوان على الشاشة الرئيسية (الموصى به) | عبر websrv |
|---|---|---|
| الملف | `eboot.bin` | `eboot.elf` |
| المكان | `/data/homebrew/LUMN00001/` | `/data/homebrew/Lumen/` و `/data/lumen/` |
| يحتاج أيضاً | ShadowMountPlus | websrv على المنفذ 8080 |
| النسخ | `scripts/deploy.sh PS5_IP` | `scripts/deploy.sh PS5_IP websrv` |

لا ترسل `eboot.elf` مباشرة إلى المنفذ 9021: سيعمل في الخلفية بلا صورة. السجل في `/data/lumen/log.txt`.

## اليد

| الزر | الوظيفة |
|---|---|
| الأنالوج الأيسر / لوحة اللمس | المؤشر |
| الأنالوج الأيمن / الأسهم | التمرير، والأسهم تتنقل بين بطاقات الرئيسية |
| ✕ / ○ | نقر / رجوع، ثم الرئيسية عند نفاد السجل |
| △ | شريط العنوان والقائمة |
| □ | لوحة المفاتيح لحقل النص، وإغلاق التبويب داخل القائمة |
| L1 / R1 | التبويبات |
| L2 / R2 / R3 | تصغير / تكبير / الحجم الافتراضي |

## config.json

أول تشغيل ينسخه إلى `/data/lumen/config.json`. عدّل تلك النسخة وأعد فتح التطبيق.

- `language`: `auto` (لغة الجهاز) أو `nl` أو `en` أو `ar` أو `fr` أو `es` أو `tr`. تتغير أيضاً من القائمة: △ ثم اللغة. نسخة websrv لا تقرأ لغة الجهاز وتبدأ بالإنجليزية.
- `youtube.light`: واجهة يوتيوب خفيفة للبحث والتصفح بدل صفحته الأصلية. `false` يعيد الموقع الأصلي.
- `shortcuts`: حتى ست بطاقات. `id` (youtube, search, favorites, downloads) يعطي عنواناً مترجماً، و`title` و`subtitle` عنواناً خاصاً بك. `icon`: play, search, star, download, globe, home, clock, shield, file. و`url` عنوان أو `lumen:youtube` أو `lumen:search` أو `lumen:downloads` أو `lumen:favorites`.
- عند التحديث من نسخة أقدم يُستبدل الملف بالجديد مع بقاء إعدادات الحجب والتحميل ومحرك البحث، وتُحفظ نسخته القديمة باسم `config-v1.json`.
- `adblock.lists`: القيمة `mini` للقائمة المصغّرة السريعة، و`full` لـ EasyList وEasyPrivacy وقوائم uBlock (حتى 20000 قاعدة).
- `adblock.block_domains`، `hide_selectors`: قواعدك. `allow_sites`: مواقع بلا حجب. `popup_allow`: نطاقات يُسمح لها بـ `window.open`.
- `youtube.skip_sponsors`: يتخطى المقاطع الدعائية التي يقدّمها صاحب الفيديو عبر SponsorBlock. يرسل معرّف الفيديو إلى `sponsor.ajay.app`. عيّنه `false` لإيقافه.
- `performance.light_pages`: يزيل الظلال والتمويه والحركات من المواقع لتسريعها. عيّنه `false` لإظهارها.
- `theme`: الألوان بصيغة `#RRGGBB`. عيّن `glow` أو `animations` إلى `false` لتخفيف الرسم.
- `width`/`height`: دقة الرسم. اتركها 1920×1080، فالمحرك يرسم بالمعالج.

## الحدود المعروفة

- **الرسم بالمعالج لا بكرت الشاشة.** الواجهة تُرسم 1080p وتُكبَّر إلى 4K. الحركات صغيرة المساحة عمداً، لكن 60fps غير مضمونة على صفحات ثقيلة.
- **الزجاج محاكى** بتدرجات وشفافية، لأن هذا المسار لا يدعم `backdrop-filter`.
- **إعلانات يوتيوب** المدمجة في البث تُكتم وتُخفى وتُتخطى، فقد ترى شاشة سوداء لحظة. يوتيوب يغيّر نظامه باستمرار، وعندها يُحدَّث `ui/youtube.js`. فيديو H.264 حتى 1080p.
- **لا يوجد DRM** (Netflix وأمثاله)، ولا WebGL ولا WebAudio.
- **التحميل** لا يدعم روابط `blob:` ولا نماذج POST، وقد يفشل خلف تسجيل دخول يعتمد على كوكيز HttpOnly أو روابط تُستخدم مرة واحدة. يتوقف عند إغلاق التطبيق.
- **نظام الجهاز:** المحرك جُرّب من مؤلفه على 13.42 فقط. `scripts/install-sdk.sh` يضيف دعم الإقلاع حتى 14.42، ولم يُجرَّب على جهاز بعد.

## الترخيص

GPL-3.0-or-later، مثل المحرك وps5-payload-sdk. إن وزّعت الملفات المبنية فانشر المصدر معها.
