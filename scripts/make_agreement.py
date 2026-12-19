"""One-page pilot agreement in Uzbek, Russian and English.
Run: uv run --no-project --python 3.11 --with reportlab python scripts/make_agreement.py"""
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor
from reportlab.lib.styles import ParagraphStyle as PS
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.graphics.shapes import Drawing, Rect
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
F = "/System/Library/Fonts/Supplemental/"
pdfmetrics.registerFont(TTFont("A", F + "Arial.ttf")); pdfmetrics.registerFont(TTFont("AB", F + "Arial Bold.ttf"))
pdfmetrics.registerFontFamily("A", normal="A", bold="AB", italic="A", boldItalic="AB")
INK, GREY, LINE = HexColor("#1a1a1a"), HexColor("#5c5c5c"), HexColor("#b5b5b5")
B = "_" * 18
T = {
"en": dict(title="Pilot agreement", sub="Joyband: table booking and host system. Free 30-day pilot.",
 fields=["Restaurant name", "Legal name and tax ID (STIR)", "Address", "Responsible manager, phone", "Pilot start date", "Joyband side (legal or full name)"],
 items=[("Free pilot.", "The pilot runs for 30 days from the start date. The restaurant pays nothing during this time."),
 ("After the pilot.", f"The price is {B} UZS a month for each branch. The restaurant pays only if it agrees in writing to continue. If it does not, the service stops and nothing is owed."),
 ("Joyband will", "set up the floor plan and booking page; train the hosts; be at the restaurant for the first shift; help by phone and Telegram during the pilot."),
 ("The restaurant will", "name a responsible manager; enter all bookings in Joyband, including phone calls and walk-ins, with the table number, and mark who came; put the booking link on its Instagram and Telegram; for visits recorded in Joyband, share the iiko bill number, table, opening and closing time, number of guests and total. No card details are shared."),
 ("Showing the results.", "Joyband may show hackathon judges and investors only what the restaurant ticks here:"),
 ("Guest data.", "Used only for bookings and this pilot. It is not sold or passed on. Guests are told why their data is needed and give consent when they book. Names, phone numbers and card details are not shown to judges or investors. Joyband hands over or deletes the data if the restaurant asks. Both sides follow the Law of Uzbekistan “On Personal Data”."),
 ("Deposits.", "Joyband does not take money or deposits from guests."),
 ("Ending the pilot.", "Either side can stop at any time with 3 days’ written notice (Telegram counts). There is no penalty. Joyband gives the restaurant its booking list in Excel."),
 ("Test version.", "The product is still being tested, so the restaurant also keeps its own copy of bookings. During the free pilot, neither side claims lost profit from the other.")],
 ticks=["Restaurant name and logo", "Number of bookings and guests who came", "Bill amounts, without guest names", "A short phone call with the judges"],
 copies="Signed in two copies, one for each side.", sides=["For the restaurant", "For Joyband"], sig=["Full name", "Position", "Signature", "Date"], stamp="Stamp (if any)"),
"ru": dict(title="Соглашение о пилотном проекте", sub="Joyband: система бронирования столов и работы хостес. Бесплатный пилот на 30 дней.",
 fields=["Название ресторана", "Юридическое название и ИНН (СТИР)", "Адрес", "Ответственный менеджер, телефон", "Дата начала пилота", "Сторона Joyband (юр. название или Ф.И.О.)"],
 items=[("Бесплатный пилот.", "Пилот длится 30 дней с даты начала. В этот период ресторан ничего не платит."),
 ("После пилота.", f"Цена: {B} сум в месяц за каждый филиал. Ресторан платит, только если письменно согласится продолжить. Если нет, сервис отключается без каких-либо платежей."),
 ("Joyband обязуется:", "подготовить схему зала и страницу бронирования; обучить хостес; присутствовать в ресторане в первую смену; помогать по телефону и в Telegram в течение пилота."),
 ("Ресторан обязуется:", "назначить ответственного менеджера; вносить в Joyband все брони, включая звонки и гостей без брони, с номером стола, и отмечать, кто пришёл; разместить ссылку на бронирование в своём Instagram и Telegram; по визитам, записанным в Joyband, передавать из iiko номер чека, стол, время открытия и закрытия, число гостей и сумму. Данные карт не передаются."),
 ("Показ результатов.", "Joyband может показывать жюри хакатона и инвесторам только то, что ресторан отметил здесь:"),
 ("Данные гостей.", "Используются только для бронирования и этого пилота, не продаются и не передаются другим. При бронировании гостю сообщают цель сбора данных, и он даёт согласие. Имена, телефоны и данные карт не показываются жюри и инвесторам. По запросу ресторана Joyband передаёт или удаляет данные. Стороны соблюдают Закон Республики Узбекистан «О персональных данных»."),
 ("Депозиты.", "Joyband не берёт с гостей деньги или депозиты."),
 ("Завершение.", "Любая сторона может остановить пилот в любое время, письменно предупредив за 3 дня (Telegram подходит). Штрафов нет. Joyband передаёт ресторану список броней в Excel."),
 ("Тестовая версия.", "Продукт ещё тестируется, поэтому ресторан также ведёт свою копию броней. В период бесплатного пилота стороны не требуют друг с друга упущенную выгоду.")],
 ticks=["Название и логотип ресторана", "Число броней и пришедших гостей", "Суммы чеков, без имён гостей", "Короткий звонок с жюри"],
 copies="Подписано в двух экземплярах, по одному для каждой стороны.", sides=["От ресторана", "От Joyband"], sig=["Ф.И.О.", "Должность", "Подпись", "Дата"], stamp="М.П. (при наличии)"),
"uz": dict(title="Sinov loyihasi bo‘yicha kelishuv", sub="Joyband: stol bron qilish va xostlar uchun tizim. 30 kunlik bepul sinov.",
 fields=["Restoran nomi", "Yuridik nomi va STIR", "Manzil", "Mas’ul menejer, telefon", "Sinov boshlanadigan sana", "Joyband tomoni (yuridik nomi yoki F.I.Sh.)"],
 items=[("Bepul sinov.", "Sinov boshlanish sanasidan 30 kun davom etadi. Bu davrda restoran hech narsa to‘lamaydi."),
 ("Sinovdan keyin.", f"Narx: har bir filial uchun oyiga {B} so‘m. Restoran faqat davom etishga yozma rozilik bersa to‘laydi. Rozilik bo‘lmasa, xizmat hech qanday to‘lovsiz to‘xtatiladi."),
 ("Joyband:", "zal sxemasi va bron sahifasini tayyorlaydi; xostlarni o‘rgatadi; birinchi smenada restoranda hozir bo‘ladi; sinov davomida telefon va Telegram orqali yordam beradi."),
 ("Restoran:", "mas’ul menejer tayinlaydi; barcha bronlarni, jumladan telefon orqali bronlar va bronsiz kelgan mehmonlarni, stol raqami bilan Joyband tizimiga kiritadi va kim kelganini belgilaydi; bron havolasini o‘z Instagram va Telegram sahifalariga joylaydi; Joyband tizimida qayd etilgan tashriflar bo‘yicha iiko’dagi chek raqami, stol, ochilgan va yopilgan vaqt, mehmonlar soni va summani beradi. Karta ma’lumotlari berilmaydi."),
 ("Natijalarni ko‘rsatish.", "Joyband xakaton hakamlar hay’ati va investorlarga faqat restoran shu yerda belgilagan ma’lumotlarni ko‘rsatishi mumkin:"),
 ("Mehmonlar ma’lumotlari.", "Faqat bron va shu sinov uchun ishlatiladi, sotilmaydi va boshqalarga berilmaydi. Bron qilishda mehmonga ma’lumot nima uchun kerakligi aytiladi va u rozilik beradi. Ism, telefon va karta ma’lumotlari hakamlar hay’ati va investorlarga ko‘rsatilmaydi. Restoran so‘rasa, Joyband ma’lumotlarni topshiradi yoki o‘chiradi. Tomonlar O‘zbekiston Respublikasining “Shaxsga doir ma’lumotlar to‘g‘risida”gi Qonuniga amal qiladi."),
 ("Depozit.", "Joyband mehmonlardan pul yoki depozit olmaydi."),
 ("Sinovni tugatish.", "Har bir tomon 3 kun oldin yozma xabar berib, istalgan vaqtda sinovni to‘xtatishi mumkin (Telegram orqali ham bo‘ladi). Jarima yo‘q. Joyband restoranga bronlar ro‘yxatini Excel faylida beradi."),
 ("Sinov versiyasi.", "Mahsulot hali sinovdan o‘tmoqda, shuning uchun restoran bronlarning o‘z nusxasini ham yuritadi. Bepul sinov davrida tomonlar bir-biridan boy berilgan foydani talab qilmaydi.")],
 ticks=["Restoran nomi va logotipi", "Bronlar va kelgan mehmonlar soni", "Chek summalari, mehmon ismisiz", "Hakamlar hay’ati bilan qisqa telefon suhbati"],
 copies="Ikki nusxada imzolandi, har bir tomonga bittadan.", sides=["Restoran nomidan", "Joyband nomidan"], sig=["F.I.Sh.", "Lavozimi", "Imzo", "Sana"], stamp="M.O‘. (mavjud bo‘lsa)"),
}
W = A4[0] - 36 * mm
def make(lang, d, path):
    s = 10
    body = PS("b", fontName="A", fontSize=s, leading=s * 1.32, textColor=INK); small = PS("s", parent=body, fontSize=8.8, leading=11, textColor=GREY)
    P = lambda t, st=body: Paragraph(t, st)
    flat = [("LEFTPADDING", (0,0), (-1,-1), 0), ("RIGHTPADDING", (0,0), (-1,-1), 0), ("TOPPADDING", (0,0), (-1,-1), 0), ("BOTTOMPADDING", (0,0), (-1,-1), 0), ("VALIGN", (0,0), (-1,-1), "TOP")]
    st = [P(d["title"], PS("t", fontName="AB", fontSize=19, leading=25, textColor=INK)), P(d["sub"], PS("u", parent=body, textColor=GREY)), Spacer(1, 7)]
    st.append(Table([[P(f, small), ""] for f in d["fields"]], colWidths=[70*mm, W - 70*mm], rowHeights=22, style=TableStyle([("LINEBELOW", (1,0), (1,-1), .6, LINE), ("VALIGN", (0,0), (-1,-1), "BOTTOM"), ("LEFTPADDING", (0,0), (-1,-1), 0), ("BOTTOMPADDING", (0,0), (-1,-1), 2)])))
    st.append(Spacer(1, 12))
    for i, (h, t) in enumerate(d["items"], 1):
        cell = [P(f"<b>{h}</b> {t}")]
        if i == 5:
            def tick(t):
                q = Drawing(9, 9); q.add(Rect(.5, .5, 8, 8, fillColor=None, strokeColor=INK, strokeWidth=.8))
                return Table([[q, P(t)]], colWidths=[14, (W - 16) / 2 - 14], style=TableStyle(flat + [("TOPPADDING", (0,0), (0,0), 1.5)]))
            k = d["ticks"]; cell += [Spacer(1, 4), Table([[tick(k[0]), tick(k[1])], [tick(k[2]), tick(k[3])]], colWidths=[(W - 16) / 2] * 2, style=TableStyle(flat + [("BOTTOMPADDING", (0,0), (-1,0), 3)]))]
        st.append(Table([[P(f"<b>{i}.</b>"), cell]], colWidths=[16, W - 16], style=TableStyle(flat + [("BOTTOMPADDING", (0,0), (-1,-1), 6)])))
    st += [Spacer(1, 3), P(d["copies"], small), Spacer(1, 5)]
    half = (W - 10*mm) / 2
    def side(n):
        r = [[P(f"<b>{d['sides'][n]}</b>"), ""]] + [[P(x, small), ""] for x in d["sig"]] + [[P(d["stamp"], small), ""]]
        return Table(r, colWidths=[24*mm, half - 24*mm], rowHeights=[17] + [25] * 4 + [22], style=TableStyle([("SPAN", (0,0), (1,0)), ("SPAN", (0,-1), (1,-1)), ("LINEBELOW", (1,1), (1,4), .6, LINE), ("VALIGN", (0,0), (-1,-1), "BOTTOM"), ("LEFTPADDING", (0,0), (-1,-1), 0), ("RIGHTPADDING", (0,0), (-1,-1), 0), ("BOTTOMPADDING", (0,0), (-1,-1), 2)]))
    st.append(Table([[side(0), "", side(1)]], colWidths=[half, 10*mm, half], style=TableStyle(flat)))
    SimpleDocTemplate(path, pagesize=A4, leftMargin=18*mm-6, rightMargin=18*mm-6, topMargin=13*mm, bottomMargin=12*mm, title="Joyband: " + d["title"], author="Joyband", lang=lang).build(st)
for l, d in T.items(): make(l, d, f"agreement/joyband_pilot_agreement_{l}.pdf")
