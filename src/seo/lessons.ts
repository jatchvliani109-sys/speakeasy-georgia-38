// src/seo/lessons.ts
//
// Short public lessons, one per common question Georgian speakers have about
// English at work. Most of them match a SpeakBusy video, so a video can point
// to its page and a page can point back to the videos.
//
// Every lesson opens with the answer in one or two sentences, because that is
// the part Google's AI answers quote. Then examples, the usual mistake and a
// one-line quiz.
//
// Georgian rules: informal შენ, natural Georgian, no em dashes. Olegi is the
// final judge of every Georgian line here.

export type Example = { en: string; ka: string; mark?: "bad" | "good" };
export type Section = { h: string; text?: string; examples?: Example[] };
export type Lesson = {
  slug: string;
  /** H1 and the page title: the question people actually search */
  title: string;
  /** under 160 characters, for the search result */
  description: string;
  /** the answer, first thing on the page */
  answer: string;
  sections: Section[];
  quiz?: { q: string; options: string[]; answer: string; why: string };
};

export const LESSONS: Lesson[] = [
  {
    slug: "make-tu-do",
    title: "Make თუ do? როდის რომელი გამოვიყენოთ",
    description: "Make და do ორივე „გაკეთებაა“, მაგრამ make ნიშნავს რაღაცის შექმნას, do კი სამუშაოს შესრულებას. წესი, მაგალითები და ხშირი შეცდომები.",
    answer: "Make და do ქართულად ორივე „გაკეთებად“ ითარგმნება. Make გამოიყენე, როცა რაღაც ახალს ქმნი: გადაწყვეტილებას, გეგმას, ზარს. Do გამოიყენე, როცა სამუშაოს ან მოვალეობას ასრულებ: დავალებას, კვლევას, საქმეს.",
    sections: [
      {
        h: "Make: როცა რაღაცას ქმნი",
        examples: [
          { en: "make a decision", ka: "გადაწყვეტილების მიღება" },
          { en: "make a plan", ka: "გეგმის შედგენა" },
          { en: "make a call", ka: "დარეკვა" },
          { en: "make a mistake", ka: "შეცდომის დაშვება" },
          { en: "make money", ka: "ფულის შოვნა" },
          { en: "make progress", ka: "წინსვლა" },
        ],
      },
      {
        h: "Do: როცა სამუშაოს ასრულებ",
        examples: [
          { en: "do your job", ka: "შენი საქმის კეთება" },
          { en: "do research", ka: "კვლევის ჩატარება" },
          { en: "do a task", ka: "დავალების შესრულება" },
          { en: "do business", ka: "ბიზნესის კეთება" },
          { en: "do someone a favor", ka: "ვინმესთვის თხოვნის შესრულება" },
          { en: "do your best", ka: "ყველაფრის გაკეთება, რაც შეგიძლია" },
        ],
      },
      {
        h: "ხშირი შეცდომები",
        examples: [
          { en: "I did a mistake.", ka: "შეცდომა დავუშვი.", mark: "bad" },
          { en: "I made a mistake.", ka: "შეცდომა დავუშვი.", mark: "good" },
          { en: "Can you make me a favor?", ka: "ერთ თხოვნას შემისრულებ?", mark: "bad" },
          { en: "Can you do me a favor?", ka: "ერთ თხოვნას შემისრულებ?", mark: "good" },
        ],
      },
      {
        h: "და ფოტო?",
        text: "ფოტოს გადაღება ინგლისურად არც make-ია და არც do. ამბობენ take a photo.",
        examples: [{ en: "Can you take a photo of the whiteboard?", ka: "დაფას ფოტოს გადაუღებ?" }],
      },
    ],
    quiz: { q: "I need to ___ a decision by Friday.", options: ["make", "do"], answer: "make", why: "გადაწყვეტილებას ქმნი, ამიტომ make a decision." },
  },
  {
    slug: "revenue-profit-income",
    title: "Revenue, profit თუ income? რა განსხვავებაა",
    description: "Revenue არის შემოსავალი გაყიდვებიდან, profit არის მოგება ხარჯების გამოკლების შემდეგ, income კი ზოგადი შემოსავალია. მაგალითები ციფრებით.",
    answer: "Revenue არის შემოსავალი გაყიდვებიდან, ხარჯების გამოკლებამდე. Profit არის მოგება, ანუ რაც რჩება ხარჯების გამოკლების შემდეგ. Income ყველაზე ზოგადი სიტყვაა: ადამიანისთვის ეს ხელფასი და სხვა შემოსავალია, კომპანიის ანგარიშებში კი net income წმინდა მოგებას ნიშნავს.",
    sections: [
      {
        h: "მარტივი მაგალითი",
        text: "კომპანიამ 100 000 ლარის პროდუქცია გაყიდა და 70 000 ლარი დახარჯა. Revenue არის 100 000 ლარი, profit კი 30 000 ლარი.",
      },
      {
        h: "წინადადებებში",
        examples: [
          { en: "Our revenue grew by 20% this year.", ka: "ჩვენი შემოსავალი წელს 20%-ით გაიზარდა." },
          { en: "We sold a lot, but our profit was small because costs were high.", ka: "ბევრი გავყიდეთ, მაგრამ მოგება მცირე იყო, რადგან ხარჯები მაღალი იყო." },
          { en: "My monthly income is 3,000 lari.", ka: "ჩემი თვიური შემოსავალი 3000 ლარია." },
          { en: "Net income was up 8% compared to last year.", ka: "წმინდა მოგება შარშანდელთან შედარებით 8%-ით გაიზარდა." },
        ],
      },
    ],
    quiz: { q: "The company had $1 million in ___ but lost money because of high costs.", options: ["revenue", "profit"], answer: "revenue", why: "ფული შემოვიდა (revenue), მაგრამ ხარჯების შემდეგ მოგება (profit) არ დარჩა." },
  },
  {
    slug: "by-tu-until",
    title: "By თუ until? „პარასკევამდე“ ინგლისურად",
    description: "By ნიშნავს „არაუგვიანეს“, until ნიშნავს „მანამდე“. ორივე ქართულად „-მდე“-ა, ამიტომ ხშირად ერევათ. წესი და მაგალითები.",
    answer: "By ნიშნავს „არაუგვიანეს“: საქმე ამ დრომდე უნდა დასრულდეს. Until ნიშნავს „მანამდე“: რაღაც ამ დრომდე გრძელდება და მერე წყდება. ქართულად ორივე „-მდე“-ა, ამიტომ ერევათ.",
    sections: [
      {
        h: "By: ვადა, რომლამდეც უნდა მოასწრო",
        examples: [
          { en: "Send me the report by Friday.", ka: "ანგარიში არაუგვიანეს პარასკევისა გამომიგზავნე." },
          { en: "Please confirm by tomorrow.", ka: "გთხოვ, ხვალამდე დამიდასტურე." },
        ],
      },
      {
        h: "Until: რაღაც გრძელდება ამ დრომდე",
        examples: [
          { en: "I'll be in the office until 6.", ka: "6 საათამდე ოფისში ვიქნები." },
          { en: "The offer is valid until December 31.", ka: "შეთავაზება 31 დეკემბრამდე მოქმედებს." },
        ],
      },
      {
        h: "ხშირი შეცდომა",
        examples: [
          { en: "Send it until Friday.", ka: "პარასკევამდე გამოგზავნე.", mark: "bad" },
          { en: "Send it by Friday.", ka: "პარასკევამდე გამოგზავნე.", mark: "good" },
        ],
      },
    ],
    quiz: { q: "I'll wait ___ 5 o'clock.", options: ["by", "until"], answer: "until", why: "ლოდინი 5 საათამდე გრძელდება, ამიტომ until." },
  },
  {
    slug: "since-tu-for",
    title: "Since თუ for? „2020-დან აქ ვმუშაობ“ ინგლისურად",
    description: "Since ასახელებს დაწყების მომენტს, for კი ხანგრძლივობას. ორივეს სჭირდება present perfect: I've worked here since 2020.",
    answer: "Since გამოიყენე, როცა ასახელებ, როდის დაიწყო რაღაც (2020-დან, ორშაბათიდან). For გამოიყენე, როცა ასახელებ, რამდენ ხანს გრძელდება (ხუთი წელი, ორი კვირა). ორივე შემთხვევაში ინგლისურად present perfect გჭირდება: I've worked here since 2020.",
    sections: [
      {
        h: "ქართული აწმყო ინგლისურად არ გადადის",
        text: "ქართულად ვამბობთ „2020-დან აქ ვმუშაობ“, აწმყო დროში. ინგლისურად ეს შეცდომაა.",
        examples: [
          { en: "I work here since 2020.", ka: "2020-დან აქ ვმუშაობ.", mark: "bad" },
          { en: "I've worked here since 2020.", ka: "2020-დან აქ ვმუშაობ.", mark: "good" },
        ],
      },
      {
        h: "Since: დაწყების მომენტი",
        examples: [
          { en: "since Monday", ka: "ორშაბათიდან" },
          { en: "since 9 a.m.", ka: "დილის 9 საათიდან" },
          { en: "since I joined the company", ka: "მას შემდეგ, რაც კომპანიაში მოვედი" },
        ],
      },
      {
        h: "For: ხანგრძლივობა",
        examples: [
          { en: "for two weeks", ka: "ორი კვირის განმავლობაში" },
          { en: "for an hour", ka: "ერთი საათი" },
          { en: "I've been a manager for five years.", ka: "ხუთი წელია, მენეჯერი ვარ." },
        ],
      },
    ],
    quiz: { q: "I've lived in Tbilisi ___ five years.", options: ["since", "for"], answer: "for", why: "ხუთი წელი ხანგრძლივობაა, ამიტომ for." },
  },
  {
    slug: "bored-tu-boring",
    title: "„მომწყინდა“ = I'm boring? -ed და -ing სიტყვები",
    description: "-ed ფორმა აღწერს, რას გრძნობ (bored), -ing ფორმა კი იმას, რაც ამ გრძნობას იწვევს (boring). bored, interested, confused, tired მაგალითებით.",
    answer: "-ed ფორმა აღწერს, რას გრძნობ შენ: bored ნიშნავს „მომწყინდა“. -ing ფორმა აღწერს, რა იწვევს ამ გრძნობას: boring ნიშნავს „მოსაწყენი“. ამიტომ „მომწყინდა“ არის I'm bored. I'm boring ნიშნავს „მოსაწყენი ადამიანი ვარ“.",
    sections: [
      {
        h: "წყვილები, რომლებიც ხშირად ერევათ",
        examples: [
          { en: "bored / boring", ka: "მომწყინდა / მოსაწყენი" },
          { en: "interested / interesting", ka: "მაინტერესებს / საინტერესო" },
          { en: "confused / confusing", ka: "დაბნეული ვარ / დამაბნეველი, გაუგებარი" },
          { en: "tired / tiring", ka: "დაღლილი ვარ / დამღლელი" },
          { en: "excited / exciting", ka: "აღფრთოვანებული ვარ / ამაღელვებელი" },
        ],
      },
      {
        h: "სამსახურის მაგალითები",
        examples: [
          { en: "The meeting was boring, so I was bored.", ka: "შეხვედრა მოსაწყენი იყო, ამიტომ მომწყინდა." },
          { en: "I'm interested in this position.", ka: "ეს პოზიცია მაინტერესებს." },
          { en: "The instructions were confusing.", ka: "ინსტრუქციები გაუგებარი იყო." },
          { en: "It was a tiring week. I'm tired.", ka: "დამღლელი კვირა იყო. დაღლილი ვარ." },
        ],
      },
    ],
    quiz: { q: "I'm very ___ in your offer.", options: ["interested", "interesting"], answer: "interested", why: "ეს შენი გრძნობაა (გაინტერესებს), ამიტომ -ed." },
  },
  {
    slug: "job-work-career",
    title: "„სამსახური“ ინგლისურად: job, work თუ career?",
    description: "Job არის კონკრეტული პოზიცია და ითვლება, work არის საქმიანობა და არ ითვლება, career კი მთელი პროფესიული გზაა. I found a work თუ a job?",
    answer: "„სამსახური“ ინგლისურად სამი სიტყვით ითარგმნება. Job არის კონკრეტული პოზიცია და ითვლება: a job, two jobs. Work არის თავად საქმიანობა ან სამუშაო ადგილი და არ ითვლება, ამიტომ „a work“ არ ითქმის. Career არის შენი მთელი პროფესიული გზა.",
    sections: [
      {
        h: "მაგალითები",
        examples: [
          { en: "I got a new job.", ka: "ახალი სამსახური ვიშოვე." },
          { en: "I have a lot of work today.", ka: "დღეს ბევრი საქმე მაქვს." },
          { en: "I'm going to work.", ka: "სამსახურში მივდივარ." },
          { en: "She wants a career in finance.", ka: "ფინანსებში კარიერის აწყობა უნდა." },
        ],
      },
      {
        h: "ხშირი შეცდომა",
        examples: [
          { en: "I found a work.", ka: "სამსახური ვიპოვე.", mark: "bad" },
          { en: "I found a job.", ka: "სამსახური ვიპოვე.", mark: "good" },
        ],
      },
    ],
    quiz: { q: "I'm going to ___ now.", options: ["job", "work"], answer: "work", why: "„სამსახურში მივდივარ“ არის go to work, ყოველგვარი a-ს გარეშე." },
  },
  {
    slug: "lend-tu-borrow",
    title: "Lend თუ borrow? სიტყვები, რომლებიც ხშირად ერევათ",
    description: "Lend ნიშნავს ათხოვებ (შენ აძლევ), borrow ნიშნავს ისესხებ (შენ იღებ). ასევე possibility და opportunity, tell და say, study და learn.",
    answer: "Lend ნიშნავს „ათხოვებ“ ან „ასესხებ“: შენ აძლევ. Borrow ნიშნავს „ისესხებ“: შენ იღებ. ამიტომ „მათხოვე ლეპტოპი“ არის Can you lend me your laptop?, და არა borrow me.",
    sections: [
      {
        h: "Lend და borrow",
        examples: [
          { en: "Can you borrow me your laptop?", ka: "ლეპტოპს მათხოვებ?", mark: "bad" },
          { en: "Can you lend me your laptop?", ka: "ლეპტოპს მათხოვებ?", mark: "good" },
          { en: "Can I borrow your laptop?", ka: "შენს ლეპტოპს ვისესხებ?", mark: "good" },
        ],
      },
      {
        h: "Possibility და opportunity",
        text: "Possibility ნიშნავს, რომ რაღაც შეიძლება მოხდეს. Opportunity არის კარგი შანსი, რომელიც უნდა გამოიყენო.",
        examples: [
          { en: "There's a possibility the deadline will move.", ka: "შესაძლოა, ვადა გადაიწიოს." },
          { en: "This job is a great opportunity.", ka: "ეს სამსახური დიდი შანსია." },
        ],
      },
      {
        h: "Tell და say",
        text: "Tell-ს სჭირდება, ვის ეუბნები: tell me. Say ასე არ გამოიყენება.",
        examples: [
          { en: "Say me the truth.", ka: "სიმართლე მითხარი.", mark: "bad" },
          { en: "Tell me the truth.", ka: "სიმართლე მითხარი.", mark: "good" },
        ],
      },
      {
        h: "Study და learn",
        text: "Study არის მეცადინეობის პროცესი, learn კი შედეგი: რაღაც ისწავლე და იცი.",
        examples: [
          { en: "I study English every day.", ka: "ყოველდღე ვმეცადინეობ ინგლისურში." },
          { en: "I learned ten new words today.", ka: "დღეს ათი ახალი სიტყვა ვისწავლე." },
        ],
      },
    ],
    quiz: { q: "Can you ___ me fifty dollars?", options: ["lend", "borrow"], answer: "lend", why: "შენ გაძლევენ ფულს, ამიტომ lend me." },
  },
  {
    slug: "false-friends",
    title: "ცრუ მეგობრები: ინგლისური სიტყვები, რომლებიც გატყუებს",
    description: "Sympathetic არ ნიშნავს სიმპათიურს, magazine არ არის მაღაზია, cabinet არ არის კაბინეტი. ქართველების ყველაზე ხშირი ცრუ მეგობრები.",
    answer: "ცრუ მეგობრები ის სიტყვებია, რომლებიც ქართულ სიტყვას ჰგავს, მაგრამ სხვა რამეს ნიშნავს. მაგალითად, sympathetic ნიშნავს თანამგრძნობს და არა სიმპათიურს, magazine კი ჟურნალია და არა მაღაზია.",
    sections: [
      {
        h: "რას ნიშნავს და რა თქვა სანაცვლოდ",
        examples: [
          { en: "sympathetic = თანამგრძნობი", ka: "სიმპათიური ინგლისურად: nice, attractive" },
          { en: "accurate = ზუსტი", ka: "აკურატული ინგლისურად: neat, tidy" },
          { en: "actual = რეალური, ფაქტობრივი", ka: "აქტუალური ინგლისურად: relevant, current" },
          { en: "magazine = ჟურნალი", ka: "მაღაზია ინგლისურად: shop, store" },
          { en: "cabinet = კარადა (ან მინისტრთა კაბინეტი)", ka: "კაბინეტი (სამუშაო ოთახი) ინგლისურად: office" },
          { en: "prospect = პერსპექტივა, პოტენციური კლიენტი", ka: "პროსპექტი (ქუჩა) ინგლისურად: avenue" },
          { en: "eventually = საბოლოოდ", ka: "ევენტუალურად (შესაძლოა) ინგლისურად: possibly" },
          { en: "concurrent = ერთდროული", ka: "კონკურენტი ინგლისურად: competitor" },
        ],
      },
      {
        h: "სამსახურის მაგალითები",
        examples: [
          { en: "I'm in my cabinet.", ka: "კაბინეტში ვარ.", mark: "bad" },
          { en: "I'm in my office.", ka: "კაბინეტში ვარ.", mark: "good" },
          { en: "Eventually, we signed the contract.", ka: "ბოლოს და ბოლოს, ხელშეკრულებას მოვაწერეთ ხელი." },
          { en: "Our main competitor lowered its prices.", ka: "ჩვენმა მთავარმა კონკურენტმა ფასები დაწია." },
        ],
      },
    ],
  },
  {
    slug: "very-s-nacvlad",
    title: "შეწყვიტე „very“-ს თქმა: 5 სიტყვა, რომელიც უკეთ ჟღერს",
    description: "Very tired ნაცვლად exhausted, very busy ნაცვლად swamped, very important ნაცვლად crucial. ბიზნეს ინგლისური, რომელიც უფრო პროფესიონალურად ჟღერს.",
    answer: "„Very“ + მარტივი სიტყვის ნაცვლად ერთი ძლიერი სიტყვა გამოიყენე: very tired ნაცვლად exhausted, very good ნაცვლად excellent, very big ნაცვლად massive, very busy ნაცვლად swamped, very important ნაცვლად crucial.",
    sections: [
      {
        h: "ხუთი ჩანაცვლება",
        examples: [
          { en: "very tired → exhausted", ka: "ძალიან დაღლილი" },
          { en: "very good → excellent", ka: "შესანიშნავი" },
          { en: "very big → massive", ka: "უზარმაზარი" },
          { en: "very busy → swamped", ka: "საქმით გადატვირთული" },
          { en: "very important → crucial", ka: "გადამწყვეტი" },
        ],
      },
      {
        h: "წინადადებებში",
        examples: [
          { en: "I'm swamped this week. Can we talk on Monday?", ka: "ამ კვირას საქმეში ვარ ჩაფლული. ორშაბათს ხომ ვილაპარაკებთ?" },
          { en: "This deal is crucial for our team.", ka: "ეს გარიგება ჩვენი გუნდისთვის გადამწყვეტია." },
          { en: "You did an excellent job.", ka: "შესანიშნავად იმუშავე." },
        ],
      },
    ],
  },
  {
    slug: "good-is-nacvlad",
    title: "შეწყვიტე „good“-ის თქმა: როგორ შეაქო ინგლისურად",
    description: "Good candidate ნაცვლად strong candidate, good price ნაცვლად competitive price, good experience ნაცვლად solid experience. 5 ძლიერი შესიტყვება.",
    answer: "ბიზნეს ინგლისურში „good“ ზოგადად ჟღერს. სიტყვას, რომელსაც აფასებ, თავისი ძლიერი წყვილი აქვს: a strong candidate, a competitive price, solid experience, an impressive presentation, a promising idea.",
    sections: [
      {
        h: "ხუთი ძლიერი შესიტყვება",
        examples: [
          { en: "a strong candidate", ka: "ძლიერი კანდიდატი" },
          { en: "a competitive price", ka: "კონკურენტული ფასი" },
          { en: "solid experience", ka: "მყარი გამოცდილება" },
          { en: "an impressive presentation", ka: "შთამბეჭდავი პრეზენტაცია" },
          { en: "a promising idea", ka: "პერსპექტიული იდეა" },
        ],
      },
      {
        h: "გასაუბრებაზე",
        examples: [
          { en: "I have solid experience in sales.", ka: "გაყიდვებში მყარი გამოცდილება მაქვს." },
          { en: "She's a strong candidate for the role.", ka: "ის ამ პოზიციისთვის ძლიერი კანდიდატია." },
        ],
      },
    ],
  },
  {
    slug: "imeilis-shecdomebi",
    title: "ხშირი შეცდომები ინგლისურ იმეილში",
    description: "I am agree, discuss about, waiting your answer: სამი შეცდომა, რომელსაც ქართველები ყველაზე ხშირად უშვებენ იმეილში, და როგორ დაწერო სწორად.",
    answer: "იმეილში ქართველების სამი ყველაზე ხშირი შეცდომაა I am agree (სწორია I agree), discuss about (სწორია discuss) და waiting your answer (სწორია I look forward to your reply ან I'm waiting for your answer).",
    sections: [
      {
        h: "სამი შეცდომა და სწორი ვარიანტი",
        examples: [
          { en: "I am agree with you.", ka: "გეთანხმები.", mark: "bad" },
          { en: "I agree with you.", ka: "გეთანხმები.", mark: "good" },
          { en: "Let's discuss about the budget.", ka: "ბიუჯეტი განვიხილოთ.", mark: "bad" },
          { en: "Let's discuss the budget.", ka: "ბიუჯეტი განვიხილოთ.", mark: "good" },
          { en: "Waiting your answer.", ka: "შენს პასუხს ველოდები.", mark: "bad" },
          { en: "I look forward to your reply.", ka: "შენს პასუხს ველოდები.", mark: "good" },
        ],
      },
      {
        h: "კიდევ ერთი",
        examples: [
          { en: "I'll send it to you on email.", ka: "იმეილზე გამოგიგზავნი.", mark: "bad" },
          { en: "I'll email it to you.", ka: "იმეილზე გამოგიგზავნი.", mark: "good" },
        ],
      },
    ],
  },
  {
    slug: "asap-eod-fyi",
    title: "ASAP, EOD, FYI: რას ნიშნავს ოფისის აბრევიატურები",
    description: "ASAP, EOD, FYI, TBD, OOO, KPI: ოფისის ყველაზე ხშირი ინგლისური აბრევიატურები ქართული ახსნითა და იმეილის მაგალითებით.",
    answer: "ASAP ნიშნავს „რაც შეიძლება მალე“, EOD „სამუშაო დღის ბოლომდე“, FYI „შენი ინფორმაციისთვის“, TBD „ჯერ გადასაწყვეტია“, OOO „ოფისში არ ვარ“, KPI კი „შესრულების მთავარი მაჩვენებელია“.",
    sections: [
      {
        h: "აბრევიატურები",
        examples: [
          { en: "ASAP: as soon as possible", ka: "რაც შეიძლება მალე" },
          { en: "EOD: end of day", ka: "სამუშაო დღის ბოლომდე" },
          { en: "FYI: for your information", ka: "შენი ინფორმაციისთვის" },
          { en: "TBD: to be decided", ka: "ჯერ გადასაწყვეტია" },
          { en: "OOO: out of office", ka: "ოფისში არ ვარ" },
          { en: "KPI: key performance indicator", ka: "შესრულების მთავარი მაჩვენებელი" },
        ],
      },
      {
        h: "იმეილში",
        examples: [
          { en: "Please send me the file by EOD.", ka: "გთხოვ, ფაილი დღის ბოლომდე გამომიგზავნე." },
          { en: "FYI, the meeting moved to 3 p.m.", ka: "შენი ინფორმაციისთვის, შეხვედრა 3 საათზე გადავიდა." },
          { en: "The launch date is TBD.", ka: "გაშვების თარიღი ჯერ არ არის გადაწყვეტილი." },
        ],
      },
    ],
  },
  {
    slug: "in-on-at",
    title: "„შეხვედრაზე ვარ“: in, on თუ at?",
    description: "შეხვედრაზე არის in a meeting, ფოტოზე in the photo, ინტერნეტში on the internet, ავტობუსში on the bus. რატომ არ გადადის -ზე და -ში ინგლისურად.",
    answer: "ქართული -ზე და -ში ინგლისურში პირდაპირ არ გადადის. „შეხვედრაზე ვარ“ არის I'm in a meeting, „ფოტოზე“ არის in the photo, „ინტერნეტში“ არის on the internet, „ავტობუსში“ კი on the bus.",
    sections: [
      {
        h: "ყველაზე ხშირი შემთხვევები",
        examples: [
          { en: "I'm on a meeting.", ka: "შეხვედრაზე ვარ.", mark: "bad" },
          { en: "I'm in a meeting.", ka: "შეხვედრაზე ვარ.", mark: "good" },
          { en: "Who is in the photo?", ka: "ვინ არის ფოტოზე?" },
          { en: "I found it on the internet.", ka: "ინტერნეტში ვიპოვე." },
          { en: "I'm on the bus.", ka: "ავტობუსში ვარ." },
          { en: "I'm at a conference.", ka: "კონფერენციაზე ვარ." },
        ],
      },
      {
        h: "ტრანსპორტი",
        text: "დიდ ტრანსპორტზე, სადაც შიგნით დადიხარ, ამბობენ on: on the bus, on the train, on the plane. მანქანაში და ტაქსიში ამბობენ in: in the car, in a taxi.",
      },
    ],
    quiz: { q: "I'm ___ a conference.", options: ["in", "on", "at"], answer: "at", why: "ღონისძიებაზე ყოფნისას ამბობენ at: at a conference." },
  },
  {
    slug: "a-an-the",
    title: "„მენეჯერი ვარ“ = I am manager? არტიკლები a, an, the",
    description: "ქართულში არტიკლები არ არის, ამიტომ ხშირად გვავიწყდება. I'm a manager, an email, the report: როდის a, როდის an და როდის the.",
    answer: "ქართულში არტიკლები არ არის, ინგლისურში კი პროფესიას a სჭირდება: I'm a manager. An გამოიყენება ხმოვნით დაწყებულ სიტყვამდე (an email), the კი მაშინ, როცა ორივემ იცით, რომელზე ლაპარაკობთ.",
    sections: [
      {
        h: "პროფესია",
        examples: [
          { en: "I am manager.", ka: "მენეჯერი ვარ.", mark: "bad" },
          { en: "I'm a manager.", ka: "მენეჯერი ვარ.", mark: "good" },
          { en: "She's an accountant.", ka: "ის ბუღალტერია." },
        ],
      },
      {
        h: "A და the",
        text: "A ნიშნავს „რომელიმე“, the კი კონკრეტულს, რომელიც ორივემ იცით.",
        examples: [
          { en: "I sent a report.", ka: "ანგარიში გავაგზავნე (რომელიღაც)." },
          { en: "Did you read the report?", ka: "ის ანგარიში წაიკითხე? (რომელზეც ვლაპარაკობდით)" },
        ],
      },
    ],
    quiz: { q: "I have ___ idea.", options: ["a", "an"], answer: "an", why: "Idea ხმოვნით იწყება, ამიტომ an idea." },
  },
  {
    slug: "shekhvedris-phrasal-verbs",
    title: "„შეხვედრა გადავდოთ“ ინგლისურად: set up, push back, call off",
    description: "შეხვედრის დანიშვნა, გადადება და გაუქმება ინგლისურად: set up, push back, call off და follow up, ქართული ახსნითა და მაგალითებით.",
    answer: "შეხვედრის დანიშვნა არის set up a meeting, გადადება push back, გაუქმება call off, შეხვედრის შემდეგ კონტაქტის გაგრძელება კი follow up.",
    sections: [
      {
        h: "ოთხი ფრაზული ზმნა",
        examples: [
          { en: "Let's set up a meeting for Monday.", ka: "ორშაბათისთვის შეხვედრა დავნიშნოთ." },
          { en: "Can we push the meeting back to Friday?", ka: "შეხვედრა პარასკევისთვის ხომ ვერ გადავდებთ?" },
          { en: "The client called off the meeting.", ka: "კლიენტმა შეხვედრა გააუქმა." },
          { en: "I'll follow up with an email.", ka: "შემდეგ იმეილს მოგწერ." },
        ],
      },
    ],
    quiz: { q: "The client called the meeting ___.", options: ["off", "up", "back"], answer: "off", why: "Call off ნიშნავს გაუქმებას." },
  },
  {
    slug: "i-dont-know-is-nacvlad",
    title: "რა თქვა „I don't know“-ის ნაცვლად სამსახურში",
    description: "Let me check, I'll look into it, I'll get back to you: როგორ უპასუხო პროფესიონალურად, როცა პასუხი ჯერ არ იცი.",
    answer: "სამსახურში „I don't know“ ხშირად უხეშად ან უმწეოდ ჟღერს. სჯობს თქვა: Let me check (გადავამოწმებ), I'll look into it (ამას გავარკვევ), I'll get back to you (მოგვიანებით გიპასუხებ) ან I'm not sure, but I think... (ზუსტად არ ვიცი, მაგრამ მგონია...).",
    sections: [
      {
        h: "ფრაზები",
        examples: [
          { en: "Let me check and get back to you.", ka: "გადავამოწმებ და მოგვიანებით გიპასუხებ." },
          { en: "I'll look into it today.", ka: "დღესვე გავარკვევ." },
          { en: "I'm not sure, but I think the deadline is Friday.", ka: "ზუსტად არ ვიცი, მაგრამ მგონია, ვადა პარასკევია." },
          { en: "That's not my area, but Nino would know.", ka: "ეს ჩემი სფერო არ არის, მაგრამ ნინომ იცის." },
        ],
      },
    ],
    quiz: { q: "I'll get ___ to you tomorrow.", options: ["back", "up", "off"], answer: "back", why: "Get back to someone ნიშნავს მოგვიანებით პასუხის გაცემას." },
  },
  {
    slug: "nu-itkvi",
    title: "ნუ იტყვი „Explain me“: 5 შეცდომა ქართულიდან პირდაპირი თარგმანით",
    description: "Explain me, question to you, send me on email, advices, repeat again: შეცდომები, რომლებიც ქართულიდან სიტყვასიტყვით თარგმნისას ჩნდება.",
    answer: "ეს შეცდომები ქართულიდან სიტყვასიტყვით თარგმნისას ჩნდება. სწორია: explain it to me, a question for you, email it to me, some advice ან some information, და repeat that.",
    sections: [
      {
        h: "ნუ იტყვი / თქვი",
        examples: [
          { en: "Explain me.", ka: "ამიხსენი.", mark: "bad" },
          { en: "Explain it to me.", ka: "ამიხსენი.", mark: "good" },
          { en: "I have a question to you.", ka: "შეკითხვა მაქვს შენთან.", mark: "bad" },
          { en: "I have a question for you.", ka: "შეკითხვა მაქვს შენთან.", mark: "good" },
          { en: "Can you give me some advices?", ka: "რჩევებს მომცემ?", mark: "bad" },
          { en: "Can you give me some advice?", ka: "რჩევებს მომცემ?", mark: "good" },
          { en: "Can you repeat again?", ka: "კიდევ ერთხელ გაიმეორებ?", mark: "bad" },
          { en: "Can you repeat that?", ka: "კიდევ ერთხელ გაიმეორებ?", mark: "good" },
        ],
      },
    ],
  },
  {
    slug: "shekhvedraze-ver-gaige",
    title: "შეხვედრაზე ვერ გაიგე? 3 ფრაზა, რომელიც გიშველის",
    description: "Could you rephrase that?, Can I get back to you on that?, Could you walk me through it?: როგორ თქვა ინგლისურად, რომ ვერ გაიგე.",
    answer: "თუ შეხვედრაზე რაღაც ვერ გაიგე, თქვი: Could you rephrase that? (სხვანაირად ხომ ვერ იტყვი?), Could you walk me through it? (ნაბიჯ-ნაბიჯ ხომ ვერ ამიხსნი?) ან Can I get back to you on that? (ამაზე მოგვიანებით გიპასუხებ).",
    sections: [
      {
        h: "ფრაზები",
        examples: [
          { en: "Sorry, could you rephrase that?", ka: "ბოდიში, სხვანაირად ხომ ვერ იტყვი?" },
          { en: "Could you walk me through the numbers?", ka: "ციფრებს ნაბიჯ-ნაბიჯ ხომ ვერ ამიხსნი?" },
          { en: "Can I get back to you on that?", ka: "ამაზე მოგვიანებით გიპასუხებ, კარგი?" },
        ],
      },
    ],
  },
  {
    slug: "biznes-idiomebi",
    title: "ბიზნეს იდიომები: ballpark figure, touch base, on the same page",
    description: "Ballpark figure, touch base და on the same page: სამი იდიომა, რომელიც ოფისში ყოველდღე გვხვდება, ქართული ახსნითა და მაგალითებით.",
    answer: "Ballpark figure ნიშნავს მიახლოებით რიცხვს, touch base ნიშნავს მოკლედ დაკავშირებას საქმის ვითარების გასარკვევად, on the same page კი იმას, რომ ერთნაირად გესმით საქმე.",
    sections: [
      {
        h: "იდიომები",
        examples: [
          { en: "Can you give me a ballpark figure?", ka: "მიახლოებით რა თანხაა?" },
          { en: "Let's touch base next week.", ka: "მომავალ კვირას დავუკავშირდეთ ერთმანეთს." },
          { en: "Let's make sure we're on the same page.", ka: "დავრწმუნდეთ, რომ ერთნაირად გვესმის." },
        ],
      },
    ],
  },
  {
    slug: "overlook-tu-oversee",
    title: "Overlook თუ oversee? შეცდომა, რომელიც გასაუბრებაზე გაგწირავს",
    description: "Oversee ნიშნავს ზედამხედველობას, overlook კი რაღაცის გამორჩენას. I overlooked the team გასაუბრებაზე ნიშნავს, რომ გუნდი უყურადღებოდ დატოვე.",
    answer: "Oversee ნიშნავს ზედამხედველობას, ხელმძღვანელობას: I oversaw a team of five. Overlook ნიშნავს რაღაცის გამორჩენას, ყურადღების მიღმა დატოვებას. ამიტომ გასაუბრებაზე I overlooked the team ნიშნავს „გუნდი უყურადღებოდ დავტოვე“.",
    sections: [
      {
        h: "მაგალითები",
        examples: [
          { en: "I overlooked a team of five.", ka: "ხუთკაციან გუნდს ვხელმძღვანელობდი.", mark: "bad" },
          { en: "I oversaw a team of five.", ka: "ხუთკაციან გუნდს ვხელმძღვანელობდი.", mark: "good" },
          { en: "I overlooked a small mistake in the report.", ka: "ანგარიშში პატარა შეცდომა გამომრჩა." },
        ],
      },
      {
        h: "Overlook-ის მეორე მნიშვნელობა",
        text: "Overlook ასევე ნიშნავს „გადაჰყურებს“.",
        examples: [{ en: "The office overlooks the river.", ka: "ოფისი მდინარეს გადაჰყურებს." }],
      },
    ],
    quiz: { q: "She ___ the whole project from start to finish.", options: ["overlooked", "oversaw"], answer: "oversaw", why: "პროექტს ხელმძღვანელობდა, ამიტომ oversaw." },
  },
];

export const findLesson = (slug: string) => {
  const s = slug.replace(/\.html$/, "");
  return LESSONS.find((l) => l.slug === s);
};
