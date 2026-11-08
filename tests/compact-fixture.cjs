"use strict";
const C = require("../cv-core.js");

module.exports = function compactFixture() {
  const data = C.empty();
  Object.assign(data.personal, {
    fullName: "Anna Nowak",
    jobTitle: "Specjalistka ds. administracji",
    email: "anna@example.com",
    phone: "+48 500 600 700",
    address: "Warszawa",
    summary:
      "Specjalistka z doświadczeniem w organizacji pracy biura, kontakcie z klientami i obsłudze dokumentacji.",
    rodo: "Wyrażam zgodę na przetwarzanie moich danych osobowych na potrzeby rekrutacji.",
  });
  data.languages = [
    { ...C.newItem("languages"), name: "Angielski", level: "B2" },
    { ...C.newItem("languages"), name: "Niemiecki", level: "A2" },
  ];
  data.skills =
    "Microsoft Excel, Microsoft Word, Obsługa CRM, Fakturowanie, Organizacja pracy biura";
  data.softSkills =
    "Komunikacja, Współpraca, Organizacja, Rozwiązywanie problemów";
  data.education = [
    {
      ...C.newItem("education"),
      school: "Uniwersytet Warszawski",
      degree: "Administracja, studia magisterskie",
      legacyDate: "2010–2015",
    },
  ];
  data.experience = Array.from({ length: 3 }, (_, index) => ({
    ...C.newItem("experience"),
    title: "Specjalistka ds. administracji " + (index + 1),
    company: "Przykładowa firma",
    legacyDate: "01.2018 – 12.2020",
    description:
      "• Prowadzenie dokumentacji biurowej i przygotowywanie raportów miesięcznych.\n• Usprawnienie procesu obsługi klientów i skrócenie czasu odpowiedzi o 20%.\n• Koordynacja współpracy z dostawcami i realizacji zamówień dla działu.",
  }));
  return data;
};
