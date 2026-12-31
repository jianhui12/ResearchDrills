(function (scope) {
  'use strict';
  // Each local draft records the source passage for presenter review.
  const examples = {
    zh: `多看一遍，还是隔天回想？大学英语词汇的延迟记忆
摘要
词汇练习通常依据当天的答题表现安排复习，但当天的高分未必能维持到一周以后。本研究考察在总学习时间相同的条件下，隔天主动回想能否提高一周后的词汇回忆率。
研究方法
研究招募了来自同一所大学的 120 名本科生，随机分配到主动回想组和重复阅读组。两组均学习同一批 40 个陌生单词，每组累计练习时间为 20 分钟。主动回想组在第二天先尝试写出词义再查看答案，重复阅读组在同一时间重新阅读材料。
研究结果
一周后的测试表明，平均回忆率从重复阅读组的 52% 提高到主动回想组的 68%。两组在学习当天的测试中表现接近。
讨论
词汇练习的安排需要考虑测试与学习之间的时间间隔。本研究的样本仅来自一所大学，结果能否推广到其他年龄段仍有待验证。后续工作将考察不同学校和年龄段的学习者。`,
    en: `Rereading or retrieval? Delayed recall of unfamiliar vocabulary
Abstract
Vocabulary practice is often scheduled using same-day performance. This study asks whether retrieval practice improves recall after one week when total practice time is held constant.
Methods
We recruited 120 undergraduates from a single university and randomly assigned them to retrieval or rereading. Both groups studied the same 40 unfamiliar words for a total of 20 minutes. On the second day the retrieval group attempted to recall each meaning before seeing the answer. The other group reread the material.
Results
After one week, mean recall increased from 52% in the rereading group to 68% in the retrieval group. The two groups performed similarly on the same-day test.
Discussion
The timing of the test matters for vocabulary practice. The sample was limited to students at one university, so generalization to other age groups remains uncertain. Future work will examine learners in other settings.`,
  };
  const choose = (lang) => (zh, en) => (lang === 'zh' ? zh : en);
  const compact = (s) => s.trim().replace(/\s+/g, ' ');
  const normalized = (s) => compact(s).normalize('NFKC').toLowerCase().replace(/\s/g, '');
  const strip = (s) =>
    compact(
      s
        .replace(/^\s*(?:#{1,6}|[*•-])\s+/, '')
        .replace(/\*\*|__|`/g, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    );
  const heading =
    /^(?:[IVX]+[.]?\s+|\d+(?:\.\d+)*[.、]?\s*)?(abstract|introduction|background|aims?|objectives?|related work|methods?|methodology|data|materials and methods|study design|experiments?|experimental setup|evaluation|results?(?: and discussion)?|findings|limitations?|discussion|conclusions?|summary|references|acknowledg[e]?ments?|bibliography|摘要|引言|绪论|背景|目的|方法|研究目的|研究方法|研究设计|实验设置|相关工作|实验|结果|研究结果|实验结果|主要发现|讨论|局限性|研究局限|结论|致谢|参考文献)[.。：:]?$/i;
  const cues = [
    /(?:本(?:文|项?研究|工作|实验)(?:旨在|考[察查]|探索|讨论|探讨|研究|关注|检验|分析|比较|评估|提出|尝试|试图|聚焦|解决)|研究目的是|旨在|能否|是否[能可]|为了解决|我们(?:研究|探究|考察|提出|比较)|\b(?:we|(?:this|the) (?:paper|study|work|article|research)) (?:aims?|seeks?|explores?|ask[s]?|test[s]?|investigates?|examine[s]?|assess(?:es)?|propos(?:e|es)|stud(?:y|ies)|compare[s]?|address(?:es)?|present[s]?|introduce[s]?|evaluat(?:e|es|ed)|analyze[s]?|investigated|examined)|\bwhether\b|\b(?:aim|goal|objective) (?:was|is)\b)/i,
    /(?:采用|选取|选用|采集|涵盖|招募|招收|纳入|入组|样本量|数据来自|数据集|对照组|基线模型|随机(?:分|抽|化)|使用|构建|分配|设计了|半结构|访谈|参与者|训练集|测试集|设定为|分为|利用|收集|随机对照|\b(?:recruit(?:ed)?|assigned|randomi[sz]ed|included|participants|enrolled|undergraduates|respondents|cohort|using|used|we use|dataset[s]?|baseline|benchmark[s]?|protocol|training data|sampled|trained|collected|interviews?|annotated|measured|implemented|compared against)\b)/i,
    /(?:结果(?:表明|显示|发现|提示|为)|测试表明|我们发现|研究发现|显著|提高|下降|降低|优于|增加|升至|降至|提升|达到|上升|相比|平均|准确率为|呈(?:正|负)相关|未发现|表明|揭示|论证了|\b(?:found|outperform\w*|improv\w*|reduc\w*|increased|achiev\w*|rose|fell|decreased|yield\w*|significant\w*|higher|lower|accuracy of|correlated|associated|suggests?|demonstrat\w*|results? (?:show\w*|indicate\w*)|showed|we show|we argue)\b)/i,
    /(?:局限|仅(?:限|在|来自|考虑|使用|覆盖|针对|涉及|包含|选取)|只(?:在|包括|考虑|覆盖)|尚未|仍需|暂未|不能|未能|未考虑|无法|有待|仍然|推广|外推|未来研究|后续研究|可能受|\b(?:limitation[s]?|limited|restricted|unclear|uncertain|only (?:a single|one|tested|evaluated|examined|studied)|cannot|may not|did not (?:assess|test|evaluate|include)|remains? (?:unclear|unknown)|future (?:work|research)|further studies|caveat|generaliz\w*|lack of)\b)/i,
  ];
  const sections = [
    /abstract|introduction|objectiv|aim|摘要|引言|研究目的|目的/i,
    /method|design|experiment|evaluation|data|方法|设计|实验设置/i,
    /result|finding|conclusion|结果|发现|结论/i,
    /limit|discussion|局限|讨论/i,
  ];
  function score(item, i) {
    const { text, section, index } = item;
    let v = (cues[i].test(text) ? 11 : 0) + (sections[i].test(section) ? 5 : 0);
    if (i === 0 && index < 6) v += 4;
    if (i === 0 && /[？?]|旨在|whether|本研究考察/i.test(text)) v += 4;
    if (
      i === 1 &&
      /招募|分配|随机|纳入|选取|训练|受试|random|recruited|enrolled|trained/i.test(text)
    )
      v += 6;
    if (
      i === 1 &&
      /control group|\bwe (?:train|evaluate|use|compare|test)\b|消融|训练集|训练.{0,20}GPU|ablation|were trained|we trained|we test|we keep/i.test(
        text
      )
    )
      v += 4;
    if (i === 2 && /(?:%|提高|升至|显著|结果显示|outperform|found|increased|reduced)/i.test(text))
      v += 4;
    if ((i === 1 || i === 2) && /\d/.test(text)) v += 3;
    if (i === 3 && /局限|仅|限制|不能|有待|限制性|limited to|unresolved|cannot/i.test(text)) v += 4;
    if (i !== 0 && i !== 3 && /future (?:research|work)|未来|今后|下一步|有待/i.test(text)) v -= 8;
    if (i !== 0 && cues[0].test(text) && !cues[i].test(text)) v -= 5;
    if (i !== 3 && cues[3].test(text) && !cues[i].test(text)) v -= 4;
    if (
      i === 3 &&
      /(?:lack|restricted|limited) (?:of|to)|不能排除|有待验证|局限性|外推|不确定性|仍需验证|无法推广/.test(
        text
      )
    )
      v += 5;
    if (i === 3 && /in future work|future research|未来工作/i.test(text)) v -= 7;
    if (/^[a-z]{2,}\b/.test(text) || /^[0-9]+[.,]\s/.test(text)) v -= 10;
    if (text.length < 16 || text.length > 245) v -= 3;
    if (/^(?:fig(?:ure)?\.?|table|图|表)\s*[0-9]|et al\.|\[\d+/i.test(text)) v -= 5;
    return v;
  }
  function evidence(source, lang) {
    const t = choose(lang);
    let title = '',
      section = '',
      index = 0;
    const records = [],
      seen = new Set();
    for (const block of source.blocks) {
      let s = strip(block.text);
      if (!s) continue;
      const name = s.match(heading)?.[1];
      if (name) {
        if (/references|bibliography|参考文献|acknowledg|致谢/i.test(name) && records.length >= 3)
          break;
        section = name;
        continue;
      }
      const start = s.match(
        /^(abstract|introduction|results?|methods?|discussion|objective|conclusions?|limitations?|摘要|研究目的|研究方法|研究结果|结论|讨论|目的|方法|结果|局限性)(?:\s*[：:—\-]\s*|\s+)/i
      );
      if (start) {
        section = start[1];
        s = s.slice(start[0].length);
      }
      if (
        /^(?:key ?words?|关键词|关键字|doi\b|arxiv:|copyright |©|https?:|通讯作者|基金项目|作者简介|\s*\[\d+\]\s+[A-Z])|[\w.+-]+@[\w.-]+\./i.test(
          s
        )
      )
        continue;
      if (
        !title &&
        !records.length &&
        !section &&
        s.length >= 5 &&
        s.length <= 120 &&
        !/[。.!！；;]$/u.test(s) &&
        !/^\d+$|University|大学.{0,8}学院|学院|department of|^[A-Z][a-z]+ [A-Z][a-z]+,/i.test(s)
      ) {
        title = s.replace(/^title[:：]\s*/i, '');
        continue;
      }
      const bits = s
        .replace(/\b(e\.g|i\.e|et al|fig|eq|dr|prof|vs|no|ref)\.\s/gi, '$1∯ ')
        .split(/(?<=[。！？；;])\s*|(?<=[.!?])\s+(?=[A-Z0-9“"(])/u);
      for (let piece of bits) {
        piece = piece.replaceAll('∯', '.').trim();
        if (piece.length > 330) {
          let group = '';
          for (const part of piece.split(/(?<=[,，:：])\s*/)) {
            if (group.length + part.length > 295) {
              if (group) add(group);
              group = '';
            }
            group = compact(group + ' ' + part);
          }
          if (group) add(group);
        } else add(piece);
      }
      function add(value) {
        const text = compact(value);
        const size = (text.match(/[\p{Script=Han}]/gu) || []).length;
        if (
          text.length > 330 ||
          (size ? size < 7 : text.split(' ').length < 5) ||
          /https?:\/\/|www\.|@\w+\./i.test(text) ||
          (text.match(/[\p{L}]/gu) || []).length < 7
        )
          return;
        const id = normalized(text);
        if (!id || seen.has(id)) return;
        seen.add(id);
        const ref = block.page
          ? t(`PDF 第 ${block.page} 页`, `PDF p. ${block.page}`)
          : t(`正文第 ${block.paragraph} 段`, `Paragraph ${block.paragraph}`);
        records.push({ text, index: index++, ref, section });
      }
      if (records.length >= 3600) break;
    }
    if (records.length < 3 || records.reduce((n, r) => n + r.text.length, 0) < 72)
      throw Error('sparse');
    const list = cues.map((_, i) =>
      records
        .map((item) => ({ item, weight: score(item, i) }))
        .sort((a, b) => b.weight - a.weight || a.item.index - b.item.index)
        .map((x) => x.item)
    );
    return { title: source.title || title || t('论文精读组会', 'Journal club'), records, list };
  }
  function question(item, context, ask, choices, why, seed) {
    const answer = ((seed % 3) + 3) % 3;
    const options = choices.slice(1);
    if (seed % 2) options.reverse();
    options.splice(answer, 0, choices[0]);
    return {
      context,
      question: ask,
      options,
      answer,
      why,
      ref: item.ref,
      source: item.text,
      sourceID: item.index,
    };
  }
  const round = (n) => String(Number(n.toFixed(6)));
  const numeric =
    /(?<![A-Za-z0-9_.])(?:\d{1,3}(?:,\d{3})+|\d{1,7})(?:\.\d+)?(?:\s*(?:%|个百分点|pp\b))?(?![A-Za-z0-9_]|\.\d)/giu;
  function quantitative(item, role, lang, seed) {
    const t = choose(lang),
      s = item.text;
    const nums = Array.from(s.matchAll(numeric))
      .filter((m) => !/^\d{4}$/.test(m[0]) || +m[0] < 1800 || +m[0] > 2100)
      .filter(
        (m) =>
          !/[\[(（]$/.test(s.slice(0, m.index)) && !/^[\])）]/.test(s.slice(m.index + m[0].length))
      );
    const pc = nums.filter((m) => m[0].endsWith('%'));
    if (
      role === 2 &&
      pc.length === 2 &&
      !/置信区间|confidence interval|\bCI\b|区间|percentile|分位|p\s*[<≥]/i.test(s)
    ) {
      const [a, b] = pc.map((m) => parseFloat(m[0]));
      const diff = Math.abs(b - a);
      const rel = a !== 0 ? (100 * diff) / a : 0;
      const distractors = [rel, (a + b) / 2, Math.max(a, b), diff / 2, Math.abs(100 - diff)]
        .map((n) => round(Number(n.toFixed(2))))
        .filter((n) => +n >= 0 && +n <= 100 && Math.abs(+n - diff) > 0.05);
      if (a >= 0 && b >= 0 && a <= 100 && b <= 100 && diff > 0 && new Set(distractors).size >= 2)
        return question(
          item,
          s,
          t(
            '只看这两个百分比，它们相差多少个百分点？',
            'What is the absolute gap between these two percentages, in percentage points?'
          ),
          [round(diff), ...Array.from(new Set(distractors)).slice(0, 2)],
          t(
            `取两者的绝对差，${Math.max(a, b)} − ${Math.min(a, b)} = ${round(diff)} 个百分点。相对变化率还需要指定比较的基准。`,
            `The absolute difference is ${Math.max(a, b)} − ${Math.min(a, b)} = ${round(diff)} percentage points. Relative change also requires a denominator.`
          ),
          seed
        );
    }
    const m =
      nums.find((m) =>
        role === 2
          ? m[0].endsWith('%')
          : /^\s*(?:名|人|例|份|组|个|万|条|所|天|分钟|次|participants|subjects|days|samples|students|patients|adults|undergraduates|datasets|trials|hours|items|images|experiments|responses)/iu.test(
              s.slice(m.index + m[0].length)
            )
      ) || nums[0];
    if (!m || /^(?:[0-9]|[0-9]{2})\.\s/.test(s) || /\d,\d{3}/.test(m[0])) return;
    const token = m[0],
      n = parseFloat(token);
    if (!(n > 0) || /[\d.]/.test(s[m.index - 1] || '') || s.split(token).length !== 2) return;
    const precision = (token.match(/\.(\d+)/)?.[1] || '').length;
    if (precision > 5 || n < 0.00001) return;
    const unit = token.slice(token.match(/^\d+(?:\.\d+)?/)[0].length);
    const tick = Math.max(10 ** -precision, Number((n * 0.12).toFixed(precision)));
    const others = [n + tick, n - tick, n - 2 * tick, n + 2 * tick, n + 3 * tick]
      .filter((v) => v > 0 && (!unit.includes('%') || v <= 100) && !(n < 1 && v >= 1))
      .map((v) => v.toFixed(precision) + unit)
      .filter((x) => x !== token && !s.includes(x));
    if (new Set(others).size < 2) return;
    const passage = s.slice(0, m.index) + '〔…〕' + s.slice(m.index + token.length);
    return question(
      item,
      passage,
      role === 1
        ? t(
            '按论文报告的研究设计，空缺处应是哪一个数值？',
            'Which value completes the reported study design?'
          )
        : t('作者实际报告的结果是哪一个？', 'Which value did the authors report here?'),
      [token, ...Array.from(new Set(others)).slice(0, 2)],
      t(`对应的原句为「${s}」`, `The source reads “${s}”`),
      seed
    );
  }
  function design(item, lang, seed) {
    const s = item.text,
      t = choose(lang);
    const ask = (prompt, good, b, c, why) => question(item, s, prompt, [good, b, c], why, seed);
    if (
      /随机(?:将.{0,28})?分[配为组到]|randomly assign|randomi[sz]ed (?:to|into|controlled)/i.test(s)
    ) {
      return ask(
        t(
          '在这个设计中，随机分组主要是在处理哪一个问题？',
          'Which problem does random allocation primarily address in this design?'
        ),
        t(
          '尽量平衡各组在处理前就存在的差异',
          'Balance pre-existing differences across treatment groups in expectation'
        ),
        t(
          '让入选的这批人更能代表目标人群',
          'Make the enrolled sample more representative of the target population'
        ),
        t(
          '减少结果测量中由评分人预期造成的偏差',
          'Reduce measurement bias from the expectations of the assessors'
        ),
        t(
          '随机分配有助于组间起点可比，但不能保证每次完全平衡。样本代表性取决于抽样，评分人预期还涉及盲法。',
          'Random allocation promotes baseline comparability in expectation. Representativeness depends on sampling, while assessor expectations concern masking.'
        )
      );
    }
    if (
      /retriever|retrieval|检索器|文档检索/i.test(s) &&
      /generat|model|train|document|模型|文档|生成/i.test(s)
    )
      return ask(
        t(
          '想知道检索到的内容是否真的帮助了模型，哪一个对照最能排除「仅仅因为输入更长」？',
          'Which control tests whether useful retrieval, rather than longer input alone, explains an improvement?'
        ),
        t(
          '固定模型和输入长度，把相关文档替换成长度匹配的无关文档',
          'Keep model and input length fixed and substitute length-matched irrelevant documents'
        ),
        t(
          '保留相关文档，将模型换成参数量更小的版本',
          'Keep relevant documents and substitute a smaller model'
        ),
        t(
          '移除全部额外文档，对比短输入和长输入',
          'Remove all additional documents and compare the short and long inputs'
        ),
        t(
          '等长替换保留了输入长度，主要改变的是文档相关性。移除全部文档同时改变了这两个因素。',
          'Matching length isolates relevance more directly. Removing all documents changes both relevance and length.'
        )
      );
    if (
      /(?:training|train(?:ed)?|训练|计算).{0,100}(?:TPU|GPU|hours?|steps|tokens|epochs?|步|小时|轮)|(?:GPUs?|TPUs?).{0,90}(?:train|hours?|训练)/i.test(
        s
      )
    )
      return ask(
        t(
          '另一组报告了不同的训练耗时。要比较训练成本，首先应补充哪项信息？',
          'Another group reports a different training time. What comparison would best clarify relative training costs?'
        ),
        t(
          '同时核对硬件、设备数量、训练工作量和结束标准',
          'Match hardware, device count, workload and the stopping criterion'
        ),
        t(
          '把总时长除以模型参数量，统一换算到每个参数',
          'Normalize total wall-clock time by parameter count'
        ),
        t(
          '仅对齐训练轮数，用总时长比较计算成本',
          'Match the number of epochs and compare elapsed times'
        ),
        t(
          '耗时也取决于硬件、并行规模和已完成的工作量。只按参数量或轮数归一化，仍会混入这些差异。',
          'Elapsed time depends on hardware, parallelism and workload. Matching parameters or epochs alone leaves these differences unresolved.'
        )
      );
    if (/消融|ablation|禁用模块|移除模块/i.test(s))
      return ask(
        t(
          '若要估计被移除部分的独立贡献，哪个对照最贴近这个目标？',
          'Which comparison would best isolate the contribution of the removed component?'
        ),
        t(
          '在相同数据划分、算力和评测规则下只切换该部分',
          'Change only that component under the same split, compute and evaluation'
        ),
        t(
          '对移除后的版本增加训练时间，让它达到同等分数',
          'Train the ablated version longer until its score matches'
        ),
        t(
          '保留完整结构并扩大测试集，重新估计平均分',
          'Keep the full system and estimate its mean on a larger test set'
        ),
        t(
          '两个条件的主要差别应是该部分是否存在。预算也改变时，分数差异就混合了两个因素。',
          'A clean contrast varies component presence. Changing training budget as well would mix two effects.'
        )
      );
    if (
      /(?:训练集|training set|training data).{0,130}(?:测试集|test set|test data)|交叉验证|cross.validation/i.test(
        s
      )
    )
      return ask(
        t(
          '假设同一个体能产生多条相似记录，需要评估对新个体的预测。应当怎样划分？',
          'Assume one person can generate several similar records. How should prediction for unseen people be evaluated?'
        ),
        t(
          '按个体分组，保证同一个体不跨训练与测试集合',
          'Group by person and keep each person entirely within one partition'
        ),
        t(
          '按每条记录独立打乱，并使各集合大小相等',
          'Randomly split individual records into equally sized sets'
        ),
        t(
          '以类别分层抽取每条记录，保持各类比例相同',
          'Stratify by class at the record level to preserve label frequencies'
        ),
        t(
          '评测对象是新个体。记录级打乱或类别分层仍可能让同一个体跨集合，导致过于乐观的估计。',
          'The target is a new person. A record-level split can still put related records in both partitions and overstate performance.'
        )
      );
  }
  // Choose among passages with different functions, without inventing claims.
  function roleQuestion(item, ev, i, lang, seed) {
    const t = choose(lang);
    if (!cues[i].test(item.text) || item.text.length > 190) return;
    const others = ev.records.filter(
      (r) =>
        r !== item &&
        r.text.length <= 190 &&
        !cues[i].test(r.text) &&
        !(i === 0 && /\d/.test(r.text)) &&
        !(i < 2 && /(\d+\s*%|结果表明|results showed)/i.test(r.text)) &&
        (i !== 0 || !/[?？]/.test(r.text))
    );
    if (others.length < 2) return;
    const candidates = others.sort(
      (a, b) =>
        Math.abs(a.text.length - item.text.length) - Math.abs(b.text.length - item.text.length)
    );
    const contexts = [
      t(
        '先区分作者提出的问题、采取的做法和对研究的评价。',
        'Distinguish the aim of the paper from the procedure and commentary.'
      ),
      t(
        '你要向没有读过论文的组员复述研究过程。',
        'You are reconstructing the study for someone who has not read it.'
      ),
      t(
        '准备组会报告时，需要把论文发现与动机、后续设想分开。',
        'Separate the reported findings from motivation and future plans.'
      ),
    ];
    const asks = [
      t(
        '下面哪一句最直接说明作者想解决什么问题？',
        'Which passage most directly identifies the problem the authors address?'
      ),
      t(
        '哪一句提供了重建研究设计所需的具体做法？',
        'Which passage gives a concrete detail needed to reconstruct the design?'
      ),
      t(
        '哪一句最直接陈述了这项研究得出的发现或主张？',
        'Which passage most directly reports a finding or claim?'
      ),
    ];
    const reasons = [
      t(
        '这句话直接给出了作者要回答的问题或要解决的任务。讨论时可继续追问，出现什么结果会改变作者的判断？',
        'This passage states the question or task. What observation could change the authors’ conclusion?'
      ),
      t(
        '这条信息说明研究具体怎样开展，可以据此检查其他研究能否复用同样的设计。',
        'This specifies part of the procedure. It can be checked when reconstructing the design.'
      ),
      t(
        '这句话报告了作者的发现或主张。它是否成立，还需要检查相应的证据。',
        'This is a reported finding or claim. Evaluate the evidence separately before endorsing it.'
      ),
    ];
    return question(
      item,
      contexts[i],
      asks[i],
      [item.text, candidates[0].text, candidates[1].text],
      reasons[i],
      seed
    );
  }
  // The fallback tests a phrase that actually occurs in the chosen passage.
  // Other options are phrases from the same paper, not synthetic facts.
  function terms(text, segmenter) {
    const tokens = text.match(/\b[A-Za-z][A-Za-z0-9-]{3,}\b/g) || [];
    if (segmenter && /\p{Script=Han}/u.test(text)) {
      for (const r of segmenter.segment(text)) {
        if (r.isWordLike && r.segment.length >= 2 && /^\p{Script=Han}+$/u.test(r.segment))
          tokens.push(r.segment);
      }
    }
    return [...new Set(tokens)].filter(
      (x) =>
        !/^(?:this|that|also|only|there|some|from|with|into|were|they|their|then|when|have|both|between|while|after|during|than|more|other|such|using|data|paper|ours|study|under|show|these|those|which|could|would|will|does|been|about|where|because|used|over|each|across|before|often|compared|based|本文|研究|方法|我们|结果|可以|进行|其中|对于|发现|数据|提出|不同|这一|通过|一个|以及|因此|表明|是否|为了|之间|使用|采用|可能|具有|需要|然而|方面|主要|能够|进一步|根据|作者|相比|利用|存在|影响|不能|该项|效果|分别|显著|其余|其他)$/i.test(
          x
        )
    );
  }
  function phraseQuestion(item, ev, i, lang, seed) {
    const t = choose(lang);
    if (!ev.words) {
      ev.segmenter =
        typeof Intl.Segmenter === 'function'
          ? new Intl.Segmenter('zh', { granularity: 'word' })
          : null;
      const group = [...new Set(ev.list.flatMap((row) => row.slice(0, 22)))];
      ev.words = new Map();
      for (const r of group)
        for (const token of terms(r.text, ev.segmenter))
          ev.words.set(token, (ev.words.get(token) || 0) + 1);
    }
    const s = item.text;
    const scoreWord = (x) =>
      Math.min(6, ev.words.get(x) || 0) +
      Math.min(10, x.length) / 2 +
      (/^[A-Z0-9-]+$/.test(x) ? 3 : 0) +
      (ev.title.includes(x) ? 2 : 0);
    for (const target of terms(s, ev.segmenter).sort((a, b) => scoreWord(b) - scoreWord(a))) {
      if (target.length > 40 || s.split(target).length !== 2) continue;
      const type = (x) => (/^\p{Script=Han}/u.test(x) ? 0 : /^[A-Z0-9-]+$/.test(x) ? 1 : 2);
      const decoys = [...ev.words.keys()].filter(
        (x) =>
          !s.toLowerCase().includes(x.toLowerCase()) && type(x) === type(target) && x.length < 40
      );
      const first = decoys.shift();
      if (!first) continue;
      const second = decoys.find((x) => normalized(x) !== normalized(first));
      if (!second) continue;
      const prompts = [
        t('原文在这里关注的是什么？', 'Which term identifies the focus of the passage?'),
        t(
          '还原作者的研究设计，缺少的是哪一项？',
          'Which term completes this description of the design?'
        ),
        t('按作者的原文，这一处应如何补全？', 'Which term completes the authors’ statement?'),
      ];
      return question(
        item,
        s.replace(target, '〔…〕'),
        prompts[i],
        [target, first, second],
        t(`原文用的是「${target}」。完整句子为「${s}」`, `The source reads “${s}”`),
        seed
      );
    }
  }
  function comparison(item, ev, lang, seed) {
    const t = choose(lang);
    const parts = item.text.split(/(?<=[,，：:])\s+/);
    const cut =
      parts.length > 1 && parts[0].length >= 12 && parts[0].length < item.text.length - 10
        ? parts[0].length
        : Math.floor(item.text.length * 0.55);
    const prefix = item.text.slice(0, cut);
    const end = item.text.slice(cut).trim();
    const alternatives = [];
    for (const r of ev.records) {
      if (r === item) continue;
      const last = r.text.slice(Math.max(1, Math.floor(r.text.length * 0.55))).trim();
      if (![end, ...alternatives].some((x) => normalized(x) === normalized(last)))
        alternatives.push(last);
      if (alternatives.length === 2) break;
    }
    if (alternatives.length !== 2) throw Error('sparse');
    return question(
      item,
      prefix + '〔…〕',
      t('根据论文原句，后面接的是哪段文字？', 'Which ending matches the original passage?'),
      [end, ...alternatives],
      t(`请核对完整原句「${item.text}」`, `Check the full sentence “${item.text}”`),
      seed
    );
  }
  const transfer =
    /推广|泛化|外推|局限于|仅在.{0,28}(?:评估|测试|验证)|仅来自|单一(?:样本|数据集|人群)|一所|单中心|跨域|generaliz|out.of.distribution|limited to|single (?:site|center|institution|dataset|university)|one university|external valid/i;
  const assoc =
    /相关(?:性|关系)|正相关|负相关|观察性|截面|横断面|observational|correlation|correlated|associated with|association between|cross.sectional/i;
  const model =
    /模型|消融|基线|数据集|算法|模块|训练|分类器|网络结构|推理成本|参数量|准确率|预测精度|accuracy|model|BLEU|Transformer|benchmark|ablation|classifier|benchmark|dataset|algorithm|module|training|parameters|inference/i;
  const qualitative =
    /访谈|文本分析|编码员|民族志|主题分析|定性|质性|叙事|interview|qualitative|thematic analysis|ethnograph|coding scheme/i;
  const timing =
    /周后|随访|延迟|长期|短期|追踪|立即|long.term|full semester|follow.up|days later|一周后|时间间隔|after (?:one|two|\d+) (?:days?|weeks?|months?)|immediate|delayed/i;
  function inference(item, role, lang, seed, variant = 0) {
    const s = item.text,
      t = choose(lang);
    const ask = (prompt, good, b, c, why) => question(item, s, prompt, [good, b, c], why, seed);
    if (role === 3) {
      if (!variant && /BLEU|ROUGE|perplexity|自动评测|自动评价指标/i.test(s))
        return ask(
          t(
            '如果只掌握这段里的自动评测分数，哪种结论仍需要独立证据？',
            'If only the automatic evaluation scores are available, which judgment needs independent evidence?'
          ),
          t(
            '目标读者是否更喜欢这个系统的输出',
            'Whether intended readers prefer the system’s outputs'
          ),
          t(
            '在给定评价规则下，作者报告了怎样的分数',
            'Which score was reported under the specified evaluation procedure'
          ),
          t(
            '同一指标、同一测试集上的两个已知分数相差多少',
            'The numerical gap between two known scores on the same metric and test set'
          ),
          t(
            '模型指标和人的偏好是不同的测量对象。要推断读者偏好，需要对应的人评或经过验证的映射。',
            'An automatic score is a different measurement from preference. Preference needs human judgments or a validated mapping.'
          )
        );
      if (!variant && transfer.test(s))
        return ask(
          t(
            '仅依据这段话，换一个样本来源时应该怎样使用原结论？',
            'What does this passage justify when the source of the sample changes?'
          ),
          t(
            '把原结论作为待检验的预期，另行验证',
            'Use the conclusion as a prediction and validate it separately'
          ),
          t(
            '沿用原来的效应估计，只扩大置信区间',
            'Keep the original effect estimate and widen its confidence interval'
          ),
          t(
            '只要样本量相同，就沿用同一个效应估计',
            'Transfer the effect estimate if the sample size matches'
          ),
          t(
            '样本来源改变可能带来系统性差异。调整区间宽度或匹配样本量都无法直接验证能否外推。',
            'A change of source can shift the population. Neither wider intervals nor equal sample sizes directly test transfer.'
          )
        );
      if (!variant && assoc.test(s))
        return ask(
          t(
            '只把这段提到的相关性作为证据，哪种解读最稳妥？',
            'If only the reported association is used as evidence, what can we infer?'
          ),
          t(
            '描述变量如何共同变化，保留反向关系或混杂的可能',
            'Describe the association while allowing reverse direction or confounding'
          ),
          t(
            '按作者介绍两个变量的顺序确定因果方向',
            'Infer the causal direction from the order in which variables appear'
          ),
          t(
            '只要估计足够精确，就可以排除共同原因',
            'Exclude a common cause once the association is precise enough'
          ),
          t(
            '相关性的大小和精度都不能单独识别因果方向。需要额外的设计或识别假设。',
            'Magnitude and precision of an association alone do not identify causal direction. That takes additional design or assumptions.'
          )
        );
      if (!variant && model.test(s))
        return ask(
          t(
            '若只看这段里的模型表现，还需要什么才能把改进归因于某一组件？',
            'Beyond the reported model performance, what would isolate one component’s contribution?'
          ),
          t(
            '固定其余条件，对照保留和移除该组件的结果',
            'Hold other conditions fixed and compare runs with and without it'
          ),
          t(
            '选完整模型在多个数据集上的最佳结果取平均',
            'Average the full model’s best results over several datasets'
          ),
          t(
            '对完整模型多次评估，缩小其分数的不确定性',
            'Repeat evaluation of the full model to narrow its uncertainty'
          ),
          t(
            '要把变化归因于组件，需要有该组件缺席时的可比结果。只提高完整模型估计的精度无法提供这个对照。',
            'Attribution requires a comparable condition without the component. Greater precision on the full model cannot supply that comparison.'
          )
        );
      if (!variant && qualitative.test(s))
        return ask(
          t(
            '如果这段材料来自受访者的描述，哪一步推断需要额外的抽样依据？',
            'If this evidence comes from interviews, which inference needs additional sampling justification?'
          ),
          t(
            '估计这一观点在整个目标人群中的占比',
            'Estimating the prevalence of a view in the target population'
          ),
          t('列举材料中出现的不同观点', 'Describing contrasting views in the material'),
          t(
            '找出与主要解释不一致的个案',
            'Identifying cases that challenge the main interpretation'
          ),
          t(
            '访谈能呈现叙述和差异。要估计人群占比，还需说明抽样机制及其代表性。',
            'Accounts can reveal differences. A population proportion also requires a justified sampling design.'
          )
        );
      return ask(
        t(
          '若要将这段话的判断扩展到新的情境，哪一项依据最关键？',
          'What matters most before extending this statement to a different setting?'
        ),
        t(
          '确认新情境满足原判断所依赖的条件，并检查反例',
          'Check the assumptions in the new setting and look for counterexamples'
        ),
        t(
          '使用与原文一致的术语和叙述顺序',
          'Use the terminology and sequence of the original account'
        ),
        t(
          '在原来的材料中补充更多支持性引文',
          'Find more supporting quotations in the original material'
        ),
        t(
          '新增情境可能改变原有条件。补充原情境中的材料，不能代替检查变化后的条件。',
          'Additional evidence in the original setting does not show whether its assumptions hold elsewhere.'
        )
      );
    }
    if (!variant && transfer.test(s))
      return ask(
        t(
          '只有一次追加研究的机会，怎样最直接检验结论能否跨情境成立？',
          'With one additional study, which design most directly tests transfer?'
        ),
        t(
          '先固定评判标准，在新来源的独立样本上检验',
          'Fix the criteria and test an independent sample from a new source'
        ),
        t(
          '将原样本多次随机重分，每次计算同一指标',
          'Randomly split the original sample several times and recompute the metric'
        ),
        t(
          '从原来源增加样本，按原流程重新估计',
          'Collect a larger sample from the original source and repeat the analysis'
        ),
        t(
          '这个追问针对样本来源的变化。重分旧样本和同来源扩样都主要反映原来源内的变动。',
          'The target is a change in source. Resplitting and enlarging the original sample mainly address variation within that source.'
        )
      );
    if (!variant && timing.test(s))
      return ask(
        t(
          '如果要检查报告的现象能保持多久，下一步最有信息量的是哪项？',
          'What would best test how long the reported pattern persists?'
        ),
        t(
          '预先约定多个随访时间，保持测量方式一致并记录失访',
          'Prespecify several follow-ups, use comparable measures and track attrition'
        ),
        t(
          '只在原时间点扩大样本，精确估计该时点的差异',
          'Enlarge the sample only at the original time point for a precise estimate'
        ),
        t(
          '追加一次更晚的测试，同时改用更难的测量任务',
          'Add a later test with a more difficult measurement task'
        ),
        t(
          '多个可比的时间点可以追踪变化。若时间和任务难度同时改变，就难以解释差异。',
          'Comparable time points help describe persistence. Changing the task as well as timing confounds the contrast.'
        )
      );
    if (!variant && model.test(s))
      return ask(
        t(
          '如果担心模型比较受训练预算影响，优先补做哪个对照？',
          'To check whether the comparison depends on training budget, what would you run next?'
        ),
        t(
          '给各方法相同的预算档位，在固定评测集上比较表现曲线',
          'Compare the methods across matched budgets on a fixed evaluation set'
        ),
        t(
          '固定评测集，让每种方法自行搜索到最高分再比较',
          'Fix the evaluation set and let each method search until it peaks'
        ),
        t(
          '仅对得分最高的方法增加训练次数，报告均值与方差',
          'Repeat training only for the winner and report its mean and variance'
        ),
        t(
          '在相同预算下比较能检查预算是否解释了差异。只重复获胜方法无法回答相对表现如何变化。',
          'Matched budgets isolate the resource contrast. Repeating the winner alone cannot show how relative performance changes.'
        )
      );
    if (!variant && qualitative.test(s))
      return ask(
        t(
          '若要挑战当前解释，下一步优先检查哪一类材料？',
          'What would most directly challenge the current interpretation?'
        ),
        t(
          '主动寻找不符合现有解释的个案并记录如何修订编码',
          'Seek discrepant cases and document changes to the coding scheme'
        ),
        t(
          '从既有典型案例中再摘取一组代表性描述',
          'Collect further quotations from the same typical cases'
        ),
        t('整理现有标签的频次，并按出现次数排序', 'Rank existing labels by how often they appear'),
        t(
          '反例能揭示解释的边界。增加同类引文或排序频次没有直接检验竞争解释。',
          'Discrepant cases probe the limits of an interpretation. More typical examples or frequency counts test it less directly.'
        )
      );
    return ask(
      t(
        '组员对这段材料提出了两种解释。下一步怎样判断哪一种更有说服力？',
        'Two explanations fit this passage. What would best distinguish them?'
      ),
      t(
        '先列出两种解释预期不同的情形，再查独立材料',
        'Identify a case with divergent predictions and examine independent evidence'
      ),
      t(
        '补充两种解释都能预测到的典型案例',
        'Collect additional typical cases predicted by both explanations'
      ),
      t(
        '只按已有材料优化两种说法，再比较与原文的一致程度',
        'Refine both accounts on the current material and compare how well they fit it'
      ),
      t(
        '能区分两种解释的材料，需要让它们给出不同的预期。这是拟议的检验，论文并未因此新增结果。',
        'A discriminating case makes the explanations predict different outcomes. This is a proposed test, not another observed result.'
      )
    );
  }
  function generate(ev, lang, i, iteration = 0, avoid = []) {
    const bank = ev.list[Math.min(i, 3)];
    let pool = bank.filter((x) => !avoid.includes(x.index) && (i > 2 || score(x, i) >= 8));
    if (i >= 3) {
      const match =
        i === 3
          ? (s) => transfer.test(s) || assoc.test(s) || model.test(s) || qualitative.test(s)
          : (s) => transfer.test(s) || timing.test(s) || model.test(s) || qualitative.test(s);
      const explicit = ev.list[3].filter(
        (x) =>
          cues[3].test(x.text) &&
          score(x, 3) > 7 &&
          (transfer.test(x.text) ||
            assoc.test(x.text) ||
            timing.test(x.text) ||
            qualitative.test(x.text)) &&
          !/future work|未来工作/i.test(x.text)
      );
      const signals = ev.list[2].filter((x) => cues[2].test(x.text) && /\d/.test(x.text));
      const contextual = [...explicit, ...signals, ...ev.list[1], ...bank].filter(
        (x) => match(x.text) && !/^[a-z]{2,}\b/.test(x.text)
      );
      if (contextual.length) pool = [...new Set(contextual)];
      if (
        i === 3 &&
        explicit.includes(bank[0]) &&
        match(bank[0].text) &&
        !/future work/i.test(bank[0].text)
      )
        pool = [bank[0], ...pool.filter((x) => x !== bank[0])];
      if (i === 4) {
        const fresh = pool.filter((x) => !avoid.includes(x.index));
        const usedTransfer = transfer.test(ev.records[avoid[3]]?.text || '');
        const different = pool.filter(
          (x) => !avoid.includes(x.index) && (!usedTransfer || !transfer.test(x.text))
        );
        const others = different.length ? different : fresh;
        if (others.length) pool = others;
        else if (pool.length > 1) pool = pool.filter((x) => !avoid.slice(3).includes(x.index));
      }
    }
    if (!pool.length) pool = bank.filter((x) => !avoid.includes(x.index));
    if (!pool.length) pool = bank;
    const item = pool[iteration % Math.min(pool.length, 10)];
    const seed = ev.title.length + ev.records.length + i * 5 + iteration;
    if (i >= 3)
      return inference(
        item,
        i,
        lang,
        seed,
        iteration > 0 && iteration % Math.min(10, pool.length) === 0 ? 1 : 0
      );
    const alt = iteration > 0 && iteration % 2 === 1;
    return (
      (i === 1 && iteration === 0 && design(item, lang, seed)) ||
      (!alt && i !== 0 && quantitative(item, i, lang, seed)) ||
      (!alt && roleQuestion(item, ev, i, lang, seed)) ||
      phraseQuestion(item, ev, i, lang, seed) ||
      roleQuestion(item, ev, i, lang, seed) ||
      comparison(item, ev, lang, seed)
    );
  }
  function draft(ev, lang) {
    const steps = [];
    for (let i = 0; i < 5; i++)
      steps.push(
        generate(
          ev,
          lang,
          i,
          0,
          steps.map((q) => q.sourceID)
        )
      );
    return { title: ev.title, steps };
  }
  const api = { examples, evidence, generate, draft };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else scope.PaperDrill = api;
})(globalThis);
