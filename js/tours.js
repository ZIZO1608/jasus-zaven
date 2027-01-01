/* جولات التدريب: لعبة وهمية على الشاشات الحقيقية، بكلام وصوت.
   بدك تغيّر الكلام؟ كلو هون. المحرك: vendor/site-tour.js
   The playable tutorial. Edit the text here; the engine lives in vendor/. */
(function () {
  "use strict";
  const J = window.Jasus;
  const t = (ar) => ({ ar });
  const at = (name) => `[data-tour="${name}"]`;
  const guessed = () => J.state.live && J.state.live.demoPick;

  const tours = [
    {
      id: "training", title: t("جولة تدريب"), description: t("جولة وهمية بتاخد دقيقة"),
      steps: [
        {
          before: () => J.demo("home"),
          title: t("تدريب سريع قبل ما تلعبوا"),
          text: t("الكل بيعرف الكلمة السرية، إلا واحد: الجاسوس. تعا نجرّب جولة وهمية، بتاخد دقيقة.")
        },
        {
          before: () => J.demo("setup", { room: true }), target: ".qr",
          title: t("إنت المضيف، وهنن بيدخلوا"),
          text: t("ابعت الرابط أو خلّيهن يمسحوا الكود. كل واحد بيكتب اسمو، وبيوصل لعندو ملفو. والوقت بيضل ع شاشتك.")
        },
        {
          before: () => J.demo("setup"), target: '[data-do="pack"][data-id="us"]',
          title: t("ملف «نحنا» هو الأخطر"),
          text: t("الكلمة السرية فيه بتكون واحد من القاعدين. وممكن تكون إنت، وإنت آخر من يعلم!")
        },
        {
          before: () => J.demo("deal"), target: at("file"), advanceOn: "change", advanceDelay: 650,
          title: t("هاد ملفك، وبصمتك هي المفتاح"),
          text: t("كل واحد بيفتح ملفو لحالو. أول ما تشيل إصبعك، بيتسكّر لحالو."),
          hint: t("جرّب: كبسة طويلة عالبصمة، اقرأ، وبعدين اترك.")
        },
        {
          before: () => J.demo("talk"), target: at("ask"), padding: 2,
          title: t("الكلمة شاورما. مين جوابو غريب؟"),
          text: t("اسألوا بذكاء: السؤال المفضوح بيعطي الكلمة للجاسوس، والجواب الغامض كتير بيخلّيهن يشكّوا فيك.")
        },
        {
          before: () => J.demo("accuse"), target: at("names"), advanceOn: "click", advanceDelay: 350,
          title: t("مين الجاسوس برأيك؟"),
          text: t("باللعبة بتعدّوا للتلاتة، وبتأشّروا كلكن سوا. هلق دورك لحالك."),
          hint: t("جرّب: اضغط الاسم يلي شاكك فيه.")
        },
        {
          before: () => J.demo("guess"), target: at("options"),
          get title() { const p = guessed(); return t(p === "d3" ? "صح! ليلى هي الجاسوس" : p ? "لأ، ليلى كانت الجاسوس" : "ليلى هي الجاسوس"); },
          text: t("مين بيحط سكر عالشاورما؟ بس لسا في فرصة: إذا الجاسوس حزر الكلمة بعشرين ثانية، بيسرق الفوز.")
        },
        {
          before: () => J.demo("paper"), target: at("headline"),
          title: t("وكل جولة بتطلع بالجريدة"),
          text: t("خبر عاجل عنكن، مع ترتيب السهرة. وبكبسة وحدة بتبعتوه للشلة.")
        }
      ]
    },
    {
      id: "roles", title: t("الأدوار السرية"), description: t("شو بيعمل كل واحد"),
      steps: [
        {
          before: () => J.demo("setup", { six: true }), target: at("roles"),
          title: t("كل ما كترتوا، بتحمى اللعبة"),
          text: t("كل دور بينفتح لما تصيروا عدد معيّن. وما حدا بيعرف مين معو شو.")
        },
        {
          before: () => J.demo("deal", { six: true, card: "agent" }), target: at("file"),
          title: t("العميل: مع الجاسوس بالسر"),
          text: t("بيعرف الكلمة، بس ما بيعرف مين الجاسوس. شغلو يضيّعكن وياخد الشبهة عنو.")
        },
        {
          before: () => J.demo("deal", { six: true, card: "detective" }), target: at("file"),
          title: t("المحقق: إلو تفتيش واحد"),
          text: t("بيختار اسم، والموبايل بيقلّو إذا هو الجاسوس. والكل بيختار اسم متلو، فما حدا بينتبه مين المحقق.")
        },
        {
          before: () => J.demo("deal", { six: true, card: "joker" }), target: at("file"),
          title: t("المجنون: بدو ياكن تشكّوا فيه"),
          text: t("إذا أشّرتوا عليه، بيربح لحالو. يعني مو كل واحد جوابو غريب هو الجاسوس!")
        },
        {
          before: () => J.demo("deal", { six: true, card: "pal" }), target: at("file"),
          title: t("الأصحاب: اتنين واثقين ببعض"),
          text: t("من ١٢ لاعب. كل واحد منهن بيعرف إنو التاني بريء. وفي كمان الملخبط: معو كلمة غلط، وما بيعرف!")
        },
        {
          before: () => J.demo("deal", { six: true, card: "spy" }), target: at("file"),
          title: t("الشبكة: أكتر من جاسوس"),
          text: t("بالقعدة الكبيرة الجواسيس بيعرفوا بعض. بس إذا مسكتوا واحد، بيعترف عالباقي.")
        }
      ]
    }
  ];

  window.SiteTour.init({
    tours, lang: "ar", launcher: false,
    voice: { default: "on", rate: 0.95 },
    theme: { accent: "#d3263a", onAccent: "#fff3ea", surface: "#fff3ea", text: "#1f171c", muted: "#6a4b4a", soft: "#f3dccf", radius: "4px", mode: "light", font: 'Plex, "IBM Plex Sans Arabic", "Segoe UI", Tahoma, sans-serif' },
    strings: {
      ar: {
        launch: "جولة تدريب", progress: "تدريب", next: "التالي", back: "رجوع", finish: "يلا نلعب", close: "سكّر التدريب",
        voiceOn: "الصوت شغّال", voiceOff: "الصوت مسكّت", noVoice: "ما في صوت عربي بهالجهاز", play: "خلّيه يمشي لحالو", pause: "وقّف"
      }
    },
    onEvent(e) {
      if (e.type === "finish") J.endDemo("setup");
      if (e.type === "stop" && e.reason !== "restart") J.endDemo(e.tour === "roles" ? "setup" : "home");
    }
  });

  /* إذا صوت اللعبة مسكّت، التدريب كمان بيبلّش ساكت */
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-tour-start]"); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    window.SiteTour.start(b.dataset.tourStart, { voice: J.state.sound });
  }, true);
})();
