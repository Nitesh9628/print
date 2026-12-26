// सिर्फ़ ग्राहक वाले pages की हिंदी। कोई शब्द सुधारना हो तो इसी list में बदलें।
const HINDI = [
 ['Photo khiskayein, chehra beech mein rakhein','फोटो खिसकाएँ, चेहरा बीच में रखें'],['kono ko kheench kar set karein','कोनों को खींचकर सेट करें'],
 ['Counter par ye OTP batayein','काउंटर पर यह OTP बताएँ'],['Screenshot le lein.','इसका स्क्रीनशॉट ले लें।'],
 ['₹ counter par cash dein',''],['online. Counter par payment dikhayein.','ऑनलाइन दिए। काउंटर पर भुगतान दिखाएँ।'],['counter par cash dein','काउंटर पर नकद दें'],
 ['PDF files (ek ya zyada, kul 10 MB)','PDF फ़ाइलें (एक या ज़्यादा, कुल 10 MB)'],['Pages (khali = sabhi; kai files ho to ginti lagataar)','पेज (खाली = सभी; कई फ़ाइलों में गिनती लगातार)'],['jaise 1-3,5','जैसे 1-3,5'],
 ['A4 par kaise aaye','A4 पर कैसे आए'],['Poora A4 page bharein','पूरा A4 पेज भरें'],['Asli shape rakhein','असली आकार रखें'],['Document photo (ek ya zyada)','दस्तावेज़ की फोटो (एक या ज़्यादा)'],['Document Photo Print','दस्तावेज़ फोटो प्रिंट'],
 ['Card kaunsa hai','कार्ड कौन-सा है'],['Aadhaar card','आधार कार्ड'],['PAN card','पैन कार्ड'],['Voter ID card','वोटर आईडी कार्ड'],['Custom size','अपना साइज़'],['Chaudai (mm)','चौड़ाई (mm)'],['Oonchai (mm)','ऊँचाई (mm)'],
 ['Front side photo','आगे वाली फोटो'],['Back side photo','पीछे वाली फोटो'],['+ Ek aur card jodein','+ एक और कार्ड जोड़ें'],['ID Card Print','आईडी कार्ड प्रिंट'],['PDF Print','PDF प्रिंट'],['Front side','आगे की तरफ़'],['Back side','पीछे की तरफ़'],
 ['Passport Photo Order','पासपोर्ट फोटो ऑर्डर'],['Photo chunein (ek ya kai log)','फोटो चुनें (एक या कई लोग)'],['Crop / Adjust','काटें / ठीक करें'],['Kitni photo chahiye','कितनी फोटो चाहिए'],['Background rang (counter par lagaya jayega)','बैकग्राउंड रंग (काउंटर पर लगाया जाएगा)'],
 ['Naam (optional)','नाम (ज़रूरी नहीं)'],['Date (optional)','तारीख (ज़रूरी नहीं)'],['Order print','प्रिंट ऑर्डर करें'],['Passport photo ka payment sirf counter par (offline) hoga.','पासपोर्ट फोटो का भुगतान सिर्फ़ काउंटर पर होगा।'],
 ['Jaisa hai','जैसा है'],['Safed','सफ़ेद'],['Neela','नीला'],['Aasmani','आसमानी'],['Laal','लाल'],['Grey','स्लेटी'],['Seedha karein','सीधा करें'],['Saturation','रंग की गहराई'],['Warmth','गर्म रंग'],['Zoom','ज़ूम'],['Flip','पलटें'],['Reset','पहले जैसा'],['Brightness','रोशनी'],['Contrast','कंट्रास्ट'],
 ['Black & white','ब्लैक एंड व्हाइट'],['Print setting','प्रिंट सेटिंग'],['Copies','कॉपी'],['File kab delete ho','फ़ाइल कब हटे'],['Print hote hi','प्रिंट होते ही'],['15 minute','15 मिनट'],['1 ghanta','1 घंटा'],['6 ghante','6 घंटे'],['24 ghante','24 घंटे'],['Get print','प्रिंट करें'],['Upload ho raha hai…','अपलोड हो रहा है…'],['Order bhej rahe hain…','ऑर्डर भेज रहे हैं…'],
 ['Payment kaise karenge','भुगतान कैसे करेंगे'],['Cash (counter par)','नकद (काउंटर पर)'],['Online UPI','ऑनलाइन UPI'],['UPI app se pay karein','UPI ऐप से भुगतान करें'],['Jiske naam se online payment kiya hai, uska naam likhein','जिसके नाम से ऑनलाइन भुगतान किया है, उसका नाम लिखें'],['pay karein','भुगतान करें'],['Pehle file chunein','पहले फ़ाइल चुनें'],['Bill nahi bana','बिल नहीं बना'],['Bill:','बिल:'],['per page','प्रति पेज'],
 ['Original','असली'],['Saaf','साफ़'],['Roshan','रोशन'],['Gehra rang','गहरा रंग'],['Auto crop','ऑटो क्रॉप'],['Dhoondh raha…','ढूँढ रहा है…'],['Kone khud lagayein','कोने खुद लगाएँ'],['Auto fail, khud lagayein','कोने खुद लगाएँ'],['Normal crop','सीधा क्रॉप'],['Perspective','तिरछा क्रॉप'],['Custom','खुद काटें'],['Ghumayein','घुमाएँ'],['Cancel','रद्द करें'],['Ho gaya','हो गया'],['Document','दस्तावेज़'],['Person','व्यक्ति'],['hatayein','हटाएँ'],['Hatayein','हटाएँ'],['Doosri file bhejein','दूसरी फ़ाइल भेजें'],
 ['File 10 MB se badi hai.','फ़ाइल 10 MB से बड़ी है।'],['Sirf PDF file chalegi.','सिर्फ़ PDF फ़ाइल चलेगी।'],['Upload nahi hua. Internet check karke dobara karein.','अपलोड नहीं हुआ। इंटरनेट देखकर दोबारा करें।'],['Upload nahi hua. Dobara karein.','अपलोड नहीं हुआ। दोबारा करें।'],['OTP nahi bana. Counter par batayein.','OTP नहीं बना। काउंटर पर बताएँ।'],
 ['Pehle payment karein, phir payment karne wale ka naam likhein.','पहले भुगतान करें, फिर भुगतान करने वाले का नाम लिखें।'],['Bill nahi bana, file dobara chunein.','बिल नहीं बना, फ़ाइल दोबारा चुनें।'],['PDF nahi khuli. Password wali file ko alag se bhejein.','PDF नहीं खुली। पासवर्ड वाली फ़ाइल अलग से भेजें।'],['Internet check karke page dobara kholein.','इंटरनेट देखकर पेज दोबारा खोलें।'],
 ['Document ki photo daalein.','दस्तावेज़ की फोटो डालें।'],['Ek order mein 6 document tak.','एक ऑर्डर में 6 दस्तावेज़ तक।'],['Card ka front aur back dono daalein.','कार्ड की आगे और पीछे दोनों फोटो डालें।'],['Front aur back dono photo daalein.','आगे और पीछे दोनों फोटो डालें।'],['Pehle is card ka front aur back dono daalein.','पहले इस कार्ड की दोनों फोटो डालें।'],['Ek order mein 4 card tak.','एक ऑर्डर में 4 कार्ड तक।'],
 ['Ek order mein 8 logon tak.','एक ऑर्डर में 8 लोगों तक।'],['Pehle photo chunein.','पहले फोटो चुनें।'],['Order bada ho gaya, kam photo ke saath bhejein.','ऑर्डर बड़ा हो गया, कम फोटो भेजें।'],['Ye photo nahi khuli. JPG ya PNG chunein.','यह फोटो नहीं खुली। JPG या PNG चुनें।'],['Pages aise likhein: 1-3,5','पेज ऐसे लिखें: 1-3,5'],
 ['A4 page','A4 पेज'],['photo','फोटो'],[' log,',' लोग,'],[' page',' पेज'],[' copy',' कॉपी'],['Color','रंगीन']
].filter(p => p[1]).sort((a, b) => b[0].length - a[0].length);
const toHindi = s => HINDI.reduce((t, [a, b]) => t.split(a).join(b), s);
function translate(n) {
  if (n.nodeType === 3) { if (/^(SCRIPT|STYLE)$/.test(n.parentNode?.tagName)) return; const t = toHindi(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; return; }
  if (n.nodeType !== 1 || /SCRIPT|STYLE/.test(n.tagName)) return;
  if (n.placeholder) n.placeholder = toHindi(n.placeholder);
  n.childNodes.forEach(translate);
}
new MutationObserver(list => list.forEach(m => m.type === 'childList' ? m.addedNodes.forEach(translate) : translate(m.target)))
  .observe(document.documentElement, {childList: true, subtree: true, characterData: true});
