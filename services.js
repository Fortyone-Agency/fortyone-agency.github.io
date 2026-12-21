/**
 * Copy for the four service pages, in both locales.
 *
 * build.js wraps each entry in the home page's header, footer and stylesheet.
 * Values may contain HTML. In Japanese headings, <wbr /> marks where a line
 * may break. Relative links resolve from /<slug>/ and /en/<slug>/.
 *
 * Page shape:
 *   topic       service name prefilled in the enquiry form's message field
 *   hero        name, title, lead, cta, evidence
 *   sections    rendered in order; `kind` selects the markup in build.js
 *               list | cards | rows
 *   contact     title, body
 */

module.exports = [
  {
    slug: "security",
    ja: {
      topic: "セキュリティ対応支援",
      title: "セキュリティの現状評価・回答・改善支援 | Fortyone Agency",
      description:
        "セキュリティの現状を評価し、大手企業から届くチェックシートの回答案と、優先順位をつけた改善案を作成します。チェックシートが届く前の準備にもご利用いただけます。",
      hero: {
        name: "セキュリティ対応支援",
        title:
          "セキュリティの<wbr />現状評価から、<wbr />審査への回答、<wbr />改善提案まで<wbr />支援します。",
        lead: "今の対策を評価し、不足している点と直し方をご提案します。大手企業からセキュリティチェックシートが届いている場合は、質問を一つずつ確認し、回答案も作成します。",
        cta: "セキュリティ対応について相談する",
        evidence:
          "コンプライアンス対応や複数のペネトレーションテストを主導してきた経験をもとに支援します。",
      },
      sections: [
        {
          kind: "list",
          title: "このような<wbr />ときに。",
          items: [
            "大手企業との取引を前に、今の対策で足りるかを確認したい。",
            "セキュリティチェックシートが届いたが、誰が回答するか決まっていない。",
            "対策が不足していることはわかっているが、何から直すべきか決められない。",
          ],
        },
        {
          kind: "rows",
          title: "評価、回答、改善を<wbr />つなげて<wbr />支援します。",
          intro:
            "必要なものだけを選べます。チェックシートが届いている場合は、その1件から始めることもできます。",
          items: [
            [
              "現状評価",
              "アカウントと権限、ログ、データの扱い、開発と運用の手順などを、設定の確認と聞き取りで調べます。できていることと不足していることを、評価レポートにまとめます。",
            ],
            [
              "チェックシートの<wbr />回答",
              "質問ごとの回答案と、根拠となる設定や規程の一覧を作成します。最終的な回答は、貴社で内容を確認し、承認したうえで提出していただきます。",
            ],
            [
              "改善提案",
              "見つかった課題をリスクの大きさと取引への影響で並べ、具体的な直し方と担当者の案を添えます。",
            ],
          ],
          follow:
            "ご希望に応じて、改善の実施、ペネトレーションテストと脆弱性対応も支援します。審査の通過や受注をお約束するものではありません。",
        },
      ],
      contact: {
        title: "セキュリティで<wbr />気になっている<wbr />ことを<wbr />お聞かせください。",
        body: "チェックシートが届いていなくても構いません。ご相談の段階で、チェックシートや社内資料をお送りいただく必要はありません。",
      },
    },
    en: {
      topic: "Security assessment and reviews",
      title: "Security assessment and questionnaire support | Fortyone Agency",
      description:
        "We assess your current security, draft answers to enterprise customers’ questionnaires and recommend what to fix first. Useful before a questionnaire arrives, too.",
      hero: {
        name: "Security assessment and reviews",
        title: "Know where your security stands, answer customer reviews and fix the gaps.",
        lead: "We assess your current security and recommend how to close the gaps. If an enterprise customer has sent a questionnaire, we also go through it question by question and draft the answers.",
        cta: "Discuss your security",
        evidence:
          "Our advice draws on experience leading compliance certification and multiple penetration tests.",
      },
      sections: [
        {
          kind: "list",
          title: "When this helps",
          items: [
            "You are about to sell to a large company and want to know whether your security is good enough.",
            "A security questionnaire has arrived, and nobody has been assigned to answer it.",
            "You know there are gaps but can’t decide what to fix first.",
          ],
        },
        {
          kind: "rows",
          title: "Assessment, answers and remediation.",
          intro:
            "Choose only what you need. If you already have a questionnaire, we can start with that one.",
          items: [
            [
              "Security assessment",
              "We check settings and interview your team about accounts and access, logging, data handling, and how you build and run software. The report sets out what is in place and what is missing.",
            ],
            [
              "Questionnaire answers",
              "A draft answer to each question, with an index of the settings and policies that support it. Your team checks and approves the final answers before they go to the customer.",
            ],
            [
              "Remediation suggestions",
              "Gaps ranked by risk and by their effect on the deal, each with a specific fix and a suggested owner.",
            ],
          ],
          follow:
            "If useful, we can go on to help carry out the fixes or run penetration testing. We don’t guarantee a passed review or a closed deal.",
        },
      ],
      contact: {
        title: "Tell us what concerns you about security.",
        body: "You don’t need to have received a questionnaire. There is also no need to send one, or any internal documents, at this stage.",
      },
    },
  },

  {
    slug: "fractional-cto",
    ja: {
      topic: "技術顧問",
      title: "技術顧問（Fractional CTO・VPoE） | Fortyone Agency",
      description:
        "CTO採用までの技術判断や、開発組織の拡大を支援します。設計の見直し、採用の優先順位、チームの役割分担を、経営陣や開発チームと一緒に決めます。",
      hero: {
        name: "技術顧問（Fractional CTO・VPoE）",
        title:
          "CTO採用までの<wbr />技術判断や、<wbr />開発組織の<wbr />拡大を<wbr />支援します。",
        lead: "経営陣と開発チームの間に入り、設計の見直し、採用の優先順位、チームの役割分担を一緒に決めます。現任のCTOや開発責任者の相談相手としてもご活用いただけます。",
        cta: "技術顧問について相談する",
        evidence:
          "国内大手テック企業で開発組織を率いた経験と、国内スタートアップへの技術支援の経験をもとに支援します。",
      },
      sections: [
        {
          kind: "list",
          title: "このような<wbr />ときに。",
          items: [
            "CTOやVPoEの採用が決まらず、技術的な判断が止まっている。",
            "採用を急いでいるが、どの役割から採るべきか決めきれない。",
            "CTOはいるが、大きな設計判断について社外の意見も聞きたい。",
          ],
        },
        {
          kind: "cards",
          title: "技術の判断と、<wbr />組織の判断を<wbr />分けて考えます。",
          items: [
            [
              "技術の判断",
              "アーキテクチャ、技術選定、自社開発と外部サービスの使い分けなど。選択肢とリスクを整理し、決めた理由を記録に残します。",
            ],
            [
              "組織の判断",
              "採用の優先順位、チームの役割分担、育成の進め方など。経営陣と開発責任者の認識を合わせながら決めます。",
            ],
          ],
        },
        {
          kind: "rows",
          title: "最初の<wbr />1か月の<wbr />進め方（例）",
          intro:
            "まず現状を把握し、急ぎの判断を一つ進めながら、その後の計画を立てます。",
          items: [
            [
              "経営陣・開発責任者への<wbr />ヒアリング",
              "事業の計画、開発の状況、判断が止まっている点を伺います。",
            ],
            [
              "急ぎの判断を<wbr />一つレビュー",
              "選択肢を比較し、結論と理由を判断メモにまとめます。",
            ],
            [
              "90日計画の<wbr />作成",
              "取り組むことを優先順に並べ、担当者と確認の時期を決めます。",
            ],
          ],
          follow:
            "その後は、定期的な設計レビューや、開発責任者・マネージャーへのメンタリングを続けることもできます。",
        },
      ],
      contact: {
        title: "今、<wbr />決めかねている<wbr />ことを<wbr />お聞かせください。",
        body: "採用、設計、チーム体制など、気になっていることを一つお書きください。概要だけで構いません。社内資料をお送りいただく必要はありません。",
      },
    },
    en: {
      topic: "Fractional CTO and VPoE",
      title: "Fractional CTO and VP of Engineering | Fortyone Agency",
      description:
        "Get experienced engineering leadership while you hire or scale. We help founders and engineering teams review designs, prioritise hiring and define team roles.",
      hero: {
        name: "Fractional CTO and VPoE",
        title: "Get experienced engineering leadership while you hire or scale.",
        lead: "We work between leadership and the engineering team to review designs, set hiring priorities and agree who does what. We can also act as a sounding board for your current CTO or engineering lead.",
        cta: "Discuss technical leadership",
        evidence:
          "Our advice draws on experience leading engineering teams at major tech companies and advising startups in Japan.",
      },
      sections: [
        {
          kind: "list",
          title: "When this helps",
          items: [
            "You haven’t found a CTO or VP of Engineering yet, and technical decisions are waiting.",
            "You need to hire quickly but can’t settle which role comes first.",
            "You have a CTO who wants an outside opinion on a major design decision.",
          ],
        },
        {
          kind: "cards",
          title: "Technology decisions and people decisions need different work.",
          items: [
            [
              "Technology decisions",
              "Architecture, technology choices, and what to build or buy. We set out the options and risks, and record why a decision was made.",
            ],
            [
              "People decisions",
              "Hiring priorities, team roles and mentoring. We help leadership and the engineering lead reach a shared view.",
            ],
          ],
        },
        {
          kind: "rows",
          title: "What a first month can look like",
          intro:
            "We learn how things work today, move one pressing decision forward and plan what comes next.",
          items: [
            [
              "Leadership interviews",
              "We ask about business plans, the state of engineering and where decisions are stuck.",
            ],
            [
              "One pressing decision",
              "We compare the options and write up the conclusion and reasons in a decision memo.",
            ],
            ["A 90-day plan", "Priorities in order, each with an owner and a date to review progress."],
          ],
          follow:
            "After that, you can continue with regular architecture reviews, or mentoring for engineering leads and managers.",
        },
      ],
      contact: {
        title: "Tell us about a decision you’re stuck on.",
        body: "It could be a hire, a design or how your team is organised. A few lines are enough, and you don’t need to send internal documents.",
      },
    },
  },

  {
    slug: "engineering-assessment",
    ja: {
      topic: "開発組織診断",
      title: "開発組織診断 | Fortyone Agency",
      description:
        "開発の遅れがどこで生まれているかを調べます。直近のリリースを企画から本番公開までたどり、ワークフロー図、調査結果、30日間の改善計画にまとめます。",
      hero: {
        name: "開発組織診断",
        title:
          "開発の遅れが<wbr />どこで<wbr />生まれているかを<wbr />調べます。",
        lead: "直近のリリースを一つ選び、企画から本番公開までの流れをたどります。チームへの聞き取りと開発データをもとに、時間がかかっている箇所と、次に試すことを整理します。",
        cta: "開発組織の診断について相談する",
        evidence:
          "3大陸にまたがる開発チームの統括や、開発組織の再編・拡大に携わった経験をもとに支援します。",
      },
      sections: [
        {
          kind: "list",
          title: "このような<wbr />ときに。",
          items: [
            "人数を増やしたのに、リリースのペースが上がらない。",
            "予定より遅れる理由について、人によって説明が違う。",
            "改善案はいくつもあるが、どれから始めるべきか決められない。",
          ],
        },
        {
          kind: "rows",
          title: "診断で<wbr />お渡しするもの",
          intro:
            "聞き取りの内容と、課題管理ツールやリポジトリに残っている記録を照らし合わせて作成します。",
          items: [
            [
              "ワークフロー図",
              "企画、設計、実装、レビュー、公開の各段階と、待ち時間が発生した箇所を示します。",
            ],
            [
              "優先順位をつけた<wbr />調査結果",
              "開発への影響が大きい順に、わかったことと根拠をまとめます。",
            ],
            [
              "30日間の<wbr />改善計画",
              "最初に試すこと、担当者の案、効果を確かめる指標を決めます。",
            ],
          ],
        },
      ],
      contact: {
        title: "最近のリリースで<wbr />気になったことを<wbr />お聞かせください。",
        body: "遅れた時期やチームの人数など、わかる範囲で構いません。社内資料や開発データをお送りいただく必要はありません。",
      },
    },
    en: {
      topic: "Engineering assessment",
      title: "Engineering assessment | Fortyone Agency",
      description:
        "Find out where engineering work gets stuck. We trace a recent release from planning to production and give you a workflow map, findings and a 30-day plan.",
      hero: {
        name: "Engineering assessment",
        title: "Find out where engineering work gets stuck.",
        lead: "We take one recent release and trace it from planning to production. Team interviews and your delivery data show where time was lost and what to try next.",
        cta: "Discuss an assessment",
        evidence:
          "Our advice draws on experience leading teams across three continents, and restructuring and growing an engineering organisation.",
      },
      sections: [
        {
          kind: "list",
          title: "When this helps",
          items: [
            "You have added people, but you aren’t releasing any faster.",
            "Everyone gives a different reason for why work runs late.",
            "There are plenty of ideas for improvement and no agreement on where to start.",
          ],
        },
        {
          kind: "rows",
          title: "What you receive",
          intro:
            "We compare what people tell us with the records in your issue tracker and repositories.",
          items: [
            [
              "Workflow map",
              "Each stage from planning and design to review and release, with the points where work waited.",
            ],
            [
              "Prioritised findings",
              "What we found and the evidence for it, starting with what affects delivery most.",
            ],
            [
              "30-day improvement plan",
              "What to try first, a suggested owner and how to tell whether it worked.",
            ],
          ],
        },
      ],
      contact: {
        title: "Tell us about a recent release that ran late.",
        body: "When it happened and the size of the team are a good start. You don’t need to send internal documents or delivery data.",
      },
    },
  },

  {
    slug: "ai-development",
    ja: {
      topic: "AI活用・開発支援",
      title: "AI活用・開発支援 | Fortyone Agency",
      description:
        "AIを開発現場やプロダクトに導入し、効果を検証します。対象を絞った試験導入で品質、コスト、応答時間を比較し、広げるかどうかの判断を支援します。",
      hero: {
        name: "AI活用・開発支援",
        title:
          "AIを<wbr />開発現場や<wbr />プロダクトに<wbr />導入し、<wbr />効果を<wbr />検証します。",
        lead: "対象を一つに絞って試験導入し、品質、コスト、応答時間を現状と比べます。その結果をもとに、広げるか、見直すか、やめるかを判断します。",
        cta: "AI活用について相談する",
        evidence:
          "営業・研修資料から、視聴者がその場で質問できる動画エージェントを生成するAI基盤の開発を支援しています。",
      },
      sections: [
        {
          kind: "list",
          title: "このような<wbr />ときに。",
          items: [
            "AIツールを導入したが、効果があったのか説明できない。",
            "プロダクトにLLMを組み込みたいが、品質の確かめ方が決まっていない。",
            "社内のデータをどこまでAIに渡してよいか、はっきりしていない。",
          ],
        },
        {
          kind: "cards",
          title: "社内での利用と、<wbr />お客様向けの機能を<wbr />分けて進めます。",
          items: [
            [
              "社内の開発ツール",
              "コーディング支援やレビュー支援など。対象の作業を決め、開発にかかる時間と手戻りの変化を確認します。",
            ],
            [
              "お客様向けの<wbr />LLM機能",
              "検索、要約、対話など。誤った回答への対処、応答時間、利用量に応じた費用も含めて設計・実装します。",
            ],
          ],
        },
        {
          kind: "rows",
          title: "小さく試し、<wbr />比べてから<wbr />決めます。",
          intro:
            "試験導入の終わりに、比較結果と、拡大・見直し・中止のいずれかの提案をまとめてお渡しします。",
          items: [
            ["対象を選ぶ", "頻度が高く、結果の良し悪しを人が判断できる作業を一つ選びます。"],
            [
              "データの扱いを<wbr />決める",
              "AIに渡してよい情報、渡さない情報、保存期間を文書にします。",
            ],
            ["現状と比べる", "同じ条件で、品質、コスト、応答時間を測ります。"],
            ["広げるかを<wbr />判断する", "事前に決めた基準と結果を照らし合わせます。"],
          ],
        },
      ],
      contact: {
        title: "AIで<wbr />試したいことを<wbr />お聞かせください。",
        body: "対象の作業が決まっていなくても構いません。ご相談の段階で、社内データをお送りいただく必要はありません。",
      },
    },
    en: {
      topic: "AI adoption and product engineering",
      title: "AI adoption and product engineering | Fortyone Agency",
      description:
        "Test where AI improves your product or engineering workflow. We run a focused pilot, compare quality, cost and latency, and help you decide whether to expand.",
      hero: {
        name: "AI adoption and product engineering",
        title: "Test where AI improves your product or engineering workflow.",
        lead: "We pilot one use case and compare its quality, cost and latency with how you work today. The results help you decide whether to expand it, change it or stop.",
        cta: "Discuss AI adoption",
        evidence:
          "We support engineering on an AI platform that turns sales and training material into video agents viewers can question in real time.",
      },
      sections: [
        {
          kind: "list",
          title: "When this helps",
          items: [
            "You have rolled out AI tools but can’t say whether they made a difference.",
            "You want an LLM feature in your product but haven’t decided how to check its quality.",
            "It isn’t clear which internal data can be shared with an AI service.",
          ],
        },
        {
          kind: "cards",
          title: "Internal tools and customer features need different tests.",
          items: [
            [
              "Internal coding tools",
              "Such as coding and review assistants. We pick a specific task and check how development time and rework change.",
            ],
            [
              "Customer-facing LLM features",
              "Such as search, summaries and chat. We design and build them with wrong answers, response times and usage costs in mind.",
            ],
          ],
        },
        {
          kind: "rows",
          title: "Start small, compare, then decide.",
          intro:
            "At the end of the pilot, you receive the comparison and a recommendation to expand, change or stop.",
          items: [
            [
              "Choose a use case",
              "One frequent task where a person can tell a good result from a bad one.",
            ],
            [
              "Agree on data use",
              "A written record of what the AI may receive, what it may not and how long data is kept.",
            ],
            [
              "Compare with today",
              "Quality, cost and latency, measured under the same conditions as your current process.",
            ],
            ["Decide whether to expand", "We check the results against criteria set before the pilot."],
          ],
        },
      ],
      contact: {
        title: "Tell us what you’d like to try with AI.",
        body: "You don’t need to have chosen a use case, and there is no need to send internal data at this stage.",
      },
    },
  },
];
