export type VocabStage = "roots" | "compounds";

export interface MavisMemoryTip {
  funnySound: string;
  legoBreakdown: string;
  story: string;
}

export interface VocabItem {
  id: string;
  stage: VocabStage;
  category: string;
  root?: string;
  word: string;
  ipa: string;
  meaning: string;
  mavisTip: MavisMemoryTip;
  contextSentence: string;
  answer: string;
  vietnameseTranslation: string;
  reversePromptVi: string;
}

export type WordUnit = VocabItem;

export const OXFORD_TOPICS = [
  "Education",
  "Technology",
  "Environment",
  "Business",
  "Health",
] as const;

export type OxfordTopic = (typeof OXFORD_TOPICS)[number];

export const VOCAB_SEED: VocabItem[] = [
  // Giai đoạn 1: 5 Gốc Từ (SPECT, JECT, PORT, DICT, TRACT)
  {
    id: "root-spect",
    stage: "roots",
    category: "Gốc từ Thị giác",
    word: "SPECT",
    ipa: "/spekt/",
    meaning: "nhìn, ngắm, quan sát",
    mavisTip: {
      funnySound: "Đọc lái: 'Sờ-péc' -> 'Sờ kính péc-xì để nhìn cho rõ!'",
      legoBreakdown: "SPECT (gốc Latinh: nhìn) = đôi mắt kính lúp soi mọi chi tiết",
      story:
        "Thám tử đeo cặp kính 'sờ-péc' siêu to khổng lồ đi soi từng dấu vân tay, thấy ai khả nghi là nhìn chằm chằm không chớp mắt.",
    },
    contextSentence:
      "The Latin root _____ means 'to look' or 'to see' in words like spectacles.",
    answer: "spect",
    vietnameseTranslation:
      "Gốc từ Latinh 'spect' có nghĩa là 'nhìn' hoặc 'thấy' trong các từ như spectacles (kính mắt).",
    reversePromptVi: "Gốc từ 'spect' có nghĩa là nhìn hoặc quan sát.",
  },
  {
    id: "root-ject",
    stage: "roots",
    category: "Gốc từ Hành động",
    word: "JECT",
    ipa: "/dʒekt/",
    meaning: "ném, phóng, đẩy ra",
    mavisTip: {
      funnySound: "Đọc lái: 'Dét!' -> 'Dét cái ghế bay vèo đi!'",
      legoBreakdown: "JECT (gốc Latinh: ném/phóng) = động tác đẩy mạnh vật gì đó ra xa",
      story:
        "Ngồi trên máy bay phản lực (jet), bấm nút một phát là ghế phóng 'dét' bay thẳng lên trời như tên lửa.",
    },
    contextSentence:
      "In vocabulary building, the root _____ carries the core action of 'throwing'.",
    answer: "ject",
    vietnameseTranslation:
      "Trong việc xây dựng từ vựng, gốc từ 'ject' mang hành động cốt lõi là 'ném/phóng'.",
    reversePromptVi: "Gốc từ 'ject' có nghĩa là ném hoặc đẩy ra.",
  },
  {
    id: "root-port",
    stage: "roots",
    category: "Gốc từ Di chuyển",
    word: "PORT",
    ipa: "/pɔːrt/",
    meaning: "mang, vác, chuyên chở",
    mavisTip: {
      funnySound: "Đọc lái: 'Pót' -> 'Pót hàng lên tàu ở bến cảng!'",
      legoBreakdown: "PORT (gốc Latinh: mang vác) = chiếc xe tải chở đồ đi khắp nơi",
      story:
        "Ở bến cảng (port), bác phu khuân vác 'pót' từng thùng hàng nặng trịch lên vai để mang sang bên kia bờ.",
    },
    contextSentence:
      "Whenever you see the root _____, think about carrying or moving something from place to place.",
    answer: "port",
    vietnameseTranslation:
      "Bất cứ khi nào bạn thấy gốc từ 'port', hãy nghĩ đến việc mang vác hoặc di chuyển thứ gì đó từ nơi này sang nơi khác.",
    reversePromptVi: "Gốc từ 'port' có nghĩa là mang hoặc vận chuyển.",
  },
  {
    id: "root-dict",
    stage: "roots",
    category: "Gốc từ Ngôn ngữ",
    word: "DICT",
    ipa: "/dɪkt/",
    meaning: "nói, tuyên bố, phán",
    mavisTip: {
      funnySound: "Đọc lái: 'Đích' -> 'Nói đúng đích luôn!'",
      legoBreakdown: "DICT (gốc Latinh: nói) = cái loa phát thanh nói to rõ ràng",
      story:
        "Ông giáo cầm micro đứng trên bục giảng, 'đích' thân đọc từng chữ cho cả lớp chép chính tả (dictation) không sót một dấu phẩy.",
    },
    contextSentence:
      "The root _____ comes from Latin and means 'to say' or 'to speak'.",
    answer: "dict",
    vietnameseTranslation:
      "Gốc từ 'dict' bắt nguồn từ tiếng Latinh và có nghĩa là 'nói' hoặc 'phát biểu'.",
    reversePromptVi: "Gốc từ 'dict' có nghĩa là nói hoặc tuyên bố.",
  },
  {
    id: "root-tract",
    stage: "roots",
    category: "Gốc từ Lực kéo",
    word: "TRACT",
    ipa: "/trækt/",
    meaning: "kéo, lôi, rút ra",
    mavisTip: {
      funnySound: "Đọc lái: 'Trách' -> 'Kéo tuột đi không kịp trách!'",
      legoBreakdown: "TRACT (gốc Latinh: kéo) = sợi dây thừng móc vào máy cày",
      story:
        "Chiếc máy kéo (tractor) nổ máy ầm ầm, dùng dây xích 'trách' một phát kéo phăng cả gốc cây cổ thụ lên khỏi mặt đất.",
    },
    contextSentence:
      "Words containing the root _____ usually involve pulling or drawing something.",
    answer: "tract",
    vietnameseTranslation:
      "Những từ chứa gốc 'tract' thường liên quan đến việc kéo hoặc rút một thứ gì đó.",
    reversePromptVi: "Gốc từ 'tract' có nghĩa là kéo hoặc rút ra.",
  },

  // Giai đoạn 2: 5 Từ Ghép Oxford 3000 Theo Chủ Đề
  {
    id: "word-inspect",
    stage: "compounds",
    category: "Công việc & Kiểm tra",
    word: "inspect",
    ipa: "/ɪnˈspekt/",
    meaning: "kiểm tra kỹ, thanh tra",
    mavisTip: {
      funnySound: "Đọc lái: 'In sờ-péc' -> 'In ra rồi sờ-péc nhìn kỹ từng dòng!'",
      legoBreakdown: "in- (vào bên trong) + SPECT (nhìn) = nhìn sâu vào bên trong",
      story:
        "Thanh tra an toàn thực phẩm bước vào bếp, 'in-sờ-péc' từng góc tủ lạnh để kiểm tra kỹ xem có nguyên liệu quá hạn không.",
    },
    contextSentence:
      "Safety officers will _____ the new factory before it opens next week.",
    answer: "inspect",
    vietnameseTranslation:
      "Các nhân viên an toàn sẽ kiểm tra kỹ nhà máy mới trước khi nó mở cửa vào tuần tới.",
    reversePromptVi: "Cảnh sát sẽ kiểm tra kỹ ngôi nhà này vào ngày mai.",
  },
  {
    id: "word-reject",
    stage: "compounds",
    category: "Giao tiếp & Quyết định",
    word: "reject",
    ipa: "/rɪˈdʒekt/",
    meaning: "từ chối, bác bỏ",
    mavisTip: {
      funnySound: "Đọc lái: 'Rì-dét' -> 'Rì rầm xong dét thẳng tay!'",
      legoBreakdown: "re- (lại, ngược lại) + JECT (ném) = ném trả ngược lại",
      story:
        "Sếp đọc bản đề xuất sơ sài xong liền 'rì-dét' ném trả ngược hồ sơ về bàn nhân viên vì chưa đạt yêu cầu.",
    },
    contextSentence:
      "The committee decided to _____ the proposal because the budget was too high.",
    answer: "reject",
    vietnameseTranslation:
      "Ủy ban đã quyết định bác bỏ đề xuất vì ngân sách quá cao.",
    reversePromptVi: "Cô ấy đã từ chối lời mời của tôi vì cô ấy bận.",
  },
  {
    id: "word-transport",
    stage: "compounds",
    category: "Di chuyển & Logistics",
    word: "transport",
    ipa: "/ˈtrænspɔːrt/",
    meaning: "vận chuyển, chuyên chở",
    mavisTip: {
      funnySound: "Đọc lái: 'Tràn pót' -> 'Chở hàng tràn cả bến pót!'",
      legoBreakdown: "trans- (xuyên qua, sang bên kia) + PORT (mang vác) = mang qua bên kia",
      story:
        "Đoàn xe tải chở trái cây tươi 'tràn-pót' xuyên qua đèo núi để mang hàng sang thành phố bên kia kịp chợ sáng.",
    },
    contextSentence:
      "Electric trains are used to _____ thousands of passengers across the city every day.",
    answer: "transport",
    vietnameseTranslation:
      "Tàu điện được sử dụng để vận chuyển hàng nghìn hành khách qua thành phố mỗi ngày.",
    reversePromptVi: "Chúng tôi dùng xe tải để vận chuyển hàng hóa đến thành phố.",
  },
  {
    id: "word-predict",
    stage: "compounds",
    category: "Dự báo & Tư duy",
    word: "predict",
    ipa: "/prɪˈdɪkt/",
    meaning: "dự đoán, tiên đoán",
    mavisTip: {
      funnySound: "Đọc lái: 'Pờ-rì đích' -> 'Nói trước khi về đích!'",
      legoBreakdown: "pre- (trước) + DICT (nói) = nói trước khi chuyện xảy ra",
      story:
        "Nhà tiên tri nhìn quả cầu pha lê rồi 'pờ-rì-đích' nói trước kết quả trận chung kết trước khi tiếng còi khai cuộc vang lên.",
    },
    contextSentence:
      "Weather experts can _____ heavy rain several days in advance.",
    answer: "predict",
    vietnameseTranslation:
      "Các chuyên gia thời tiết có thể dự đoán mưa lớn trước nhiều ngày.",
    reversePromptVi: "Rất khó để dự đoán thời tiết vào tháng tới.",
  },
  {
    id: "word-extract",
    stage: "compounds",
    category: "Khai thác & Xử lý",
    word: "extract",
    ipa: "/ɪkˈstrækt/",
    meaning: "chiết xuất, nhổ, rút ra",
    mavisTip: {
      funnySound: "Đọc lái: 'Ếch trách' -> 'Kéo con ếch ra khỏi hang!'",
      legoBreakdown: "ex- (ra ngoài) + TRACT (kéo) = kéo từ bên trong ra ngoài",
      story:
        "Nha sĩ dùng kìm nhẹ nhàng 'ếch-trách' kéo chiếc răng khôn mọc lệch ra ngoài trong một nốt nhạc.",
    },
    contextSentence:
      "The company uses natural methods to _____ essential oil from fresh lemons.",
    answer: "extract",
    vietnameseTranslation:
      "Công ty sử dụng các phương pháp tự nhiên để chiết xuất tinh dầu từ chanh tươi.",
    reversePromptVi: "Họ chiết xuất nước ép từ những quả cam tươi.",
  },
];
