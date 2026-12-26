import { prisma } from '../utils/prisma';

export interface HrTemplateSeed {
  docType: string;
  category: 'APPOINTMENT' | 'EMPLOYMENT' | 'COMPENSATION' | 'DISCIPLINARY' | 'SEPARATION' | 'TRAINEE' | 'OTHER';
  labelEn: string;
  labelBn: string;
  requiresApproval: boolean;
  recipientHint: 'EMPLOYEE' | 'TRAINEE' | 'BOTH';
  titleEn: string;
  titleBn: string;
  subjectEn: string;
  subjectBn: string;
  bodyEn: string;
  bodyBn: string;
  closingEn: string;
  closingBn: string;
}

export const HR_DOCUMENT_CATALOG: HrTemplateSeed[] = [
  {
    docType: 'APPOINTMENT_LETTER',
    category: 'APPOINTMENT',
    labelEn: 'Appointment Letter',
    labelBn: 'নিয়োগপত্র',
    requiresApproval: true,
    recipientHint: 'EMPLOYEE',
    titleEn: 'Appointment Letter',
    titleBn: 'নিয়োগপত্র',
    subjectEn: 'Appointment to the position of {{designation}}',
    subjectBn: '{{designation}} পদে নিয়োগ প্রদান প্রসঙ্গে',
    bodyEn:
      'Dear {{employee_name}},\n\nWe are pleased to appoint you to the position of {{designation}} in the {{department}} Department at {{hospital_name}}, effective from {{joining_date}}. Your employee identification number is {{employee_id}}.\n\nDuring your tenure, you are expected to uphold the highest standards of patient care, clinical ethics, confidentiality, and institutional policies. Your monthly base compensation will be {{salary}}, subject to statutory deductions and hospital payroll policy.\n\nPlease report to the Human Resources Department with your original credentials on your joining date.',
    bodyBn:
      'প্রিয় {{employee_name}},\n\nআমরা আনন্দের সাথে জানাচ্ছি যে, আপনাকে {{hospital_name}}-এর {{department}} বিভাগে {{designation}} পদে নিয়োগ প্রদান করা হয়েছে, যা {{joining_date}} তারিখ থেকে কার্যকর হবে। আপনার কর্মী পরিচিতি নম্বর হলো {{employee_id}}।\n\nআপনার কর্মকালীন সময়ে রোগীসেবা, পেশাগত নৈতিকতা, গোপনীয়তা ও হাসপাতালের সকল নীতিমালা সর্বোচ্চ মানদণ্ডে অনুসরণ করবেন বলে আমরা আশা করি। আপনার মাসিক মূল বেতন {{salary}} (প্রযোজ্য বিধি মোতাবেক কর্তন সাপেক্ষে)।\n\nযোগদানের তারিখে অনুগ্রহপূর্বক আপনার মূল সনদপত্রসহ মানবসম্পদ বিভাগে উপস্থিত থাকুন।',
    closingEn: 'Sincerely,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'বিনীত,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'OFFER_LETTER',
    category: 'APPOINTMENT',
    labelEn: 'Offer Letter',
    labelBn: 'চাকরির প্রস্তাবপত্র',
    requiresApproval: true,
    recipientHint: 'EMPLOYEE',
    titleEn: 'Offer of Employment',
    titleBn: 'চাকরির প্রস্তাবপত্র',
    subjectEn: 'Offer for the position of {{designation}}',
    subjectBn: '{{designation}} পদে চাকরির প্রস্তাব প্রসঙ্গে',
    bodyEn:
      'Dear {{employee_name}},\n\nFollowing your recent selection process, {{hospital_name}} is pleased to extend an offer of employment for the position of {{designation}} in the {{department}} Department.\n\nYour tentative joining date is {{joining_date}}, with a proposed monthly base salary of {{salary}}. This offer is subject to successful verification of your academic credentials, professional licenses, and medical fitness clearance.\n\nPlease confirm your acceptance by signing and returning a copy of this letter on or before {{effective_date}}.',
    bodyBn:
      'প্রিয় {{employee_name}},\n\nসাম্প্রতিক নির্বাচন প্রক্রিয়ার ভিত্তিতে {{hospital_name}} আপনাকে {{department}} বিভাগে {{designation}} পদে চাকরির প্রস্তাব প্রদান করতে পেরে আনন্দিত।\n\nআপনার সম্ভাব্য যোগদানের তারিখ {{joining_date}} এবং প্রস্তাবিত মাসিক মূল বেতন {{salary}}। এই প্রস্তাব আপনার শিক্ষাগত সনদ, পেশাগত লাইসেন্স ও চিকিৎসাগত ফিটনেস যাচাইকরণ সাপেক্ষে কার্যকর হবে।\n\nঅনুগ্রহপূর্বক {{effective_date}} তারিখের মধ্যে এই পত্রের একটি স্বাক্ষরিত অনুলিপি ফেরত পাঠিয়ে আপনার সম্মতি নিশ্চিত করুন।',
    closingEn: 'Warm regards,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'শুভেচ্ছান্তে,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'EMPLOYMENT_CONFIRMATION',
    category: 'EMPLOYMENT',
    labelEn: 'Employment Confirmation',
    labelBn: 'চাকরি স্থায়ীকরণপত্র',
    requiresApproval: true,
    recipientHint: 'EMPLOYEE',
    titleEn: 'Confirmation of Employment',
    titleBn: 'চাকরি স্থায়ীকরণপত্র',
    subjectEn: 'Confirmation of permanent employment — {{employee_id}}',
    subjectBn: 'চাকরি স্থায়ীকরণ প্রসঙ্গে — {{employee_id}}',
    bodyEn:
      'Dear {{employee_name}},\n\nWe are pleased to inform you that following the satisfactory review of your performance in the {{department}} Department, your employment as {{designation}} (Employee ID: {{employee_id}}) at {{hospital_name}} is hereby confirmed effective {{effective_date}}.\n\nAll other terms and conditions of your original appointment dated {{joining_date}} remain unchanged. We thank you for your dedication and look forward to your continued contribution.',
    bodyBn:
      'প্রিয় {{employee_name}},\n\nআমরা আনন্দের সাথে জানাচ্ছি যে, {{department}} বিভাগে আপনার সন্তোষজনক কর্মদক্ষতা পর্যালোচনার ভিত্তিতে {{hospital_name}}-এ {{designation}} (পরিচিতি নম্বর: {{employee_id}}) পদে আপনার চাকরি {{effective_date}} তারিখ থেকে স্থায়ী করা হলো।\n\n{{joining_date}} তারিখের মূল নিয়োগপত্রের অন্যান্য সকল শর্তাবলি অপরিবর্তিত থাকবে। আপনার নিষ্ঠার জন্য ধন্যবাদ এবং ভবিষ্যতেও আপনার অব্যাহত অবদান কামনা করি।',
    closingEn: 'Sincerely,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'বিনীত,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'PROBATION_CONFIRMATION',
    category: 'EMPLOYMENT',
    labelEn: 'Probation Confirmation',
    labelBn: 'শিক্ষানবিশকাল সমাপ্তি ও স্থায়ীকরণপত্র',
    requiresApproval: true,
    recipientHint: 'EMPLOYEE',
    titleEn: 'Probation Completion & Confirmation',
    titleBn: 'শিক্ষানবিশকাল সমাপ্তি ও স্থায়ীকরণপত্র',
    subjectEn: 'Successful completion of probation — {{employee_id}}',
    subjectBn: 'সফলভাবে শিক্ষানবিশকাল সমাপ্তি প্রসঙ্গে — {{employee_id}}',
    bodyEn:
      'Dear {{employee_name}},\n\nThis is to confirm that you have successfully completed your probationary period as {{designation}} (ID: {{employee_id}}) in the {{department}} Department at {{hospital_name}}, effective {{effective_date}}.\n\nBased on your supervisor evaluation since your joining date of {{joining_date}}, management has approved your transition to confirmed status. You are now entitled to all regular employee benefits per hospital policy.',
    bodyBn:
      'প্রিয় {{employee_name}},\n\nএতদ্বারা নিশ্চিত করা যাচ্ছে যে, আপনি {{hospital_name}}-এর {{department}} বিভাগে {{designation}} (পরিচিতি: {{employee_id}}) পদে আপনার শিক্ষানবিশকাল সফলভাবে সম্পন্ন করেছেন, যা {{effective_date}} তারিখ থেকে কার্যকর।\n\n{{joining_date}} তারিখ থেকে আপনার তত্ত্বাবধায়কের মূল্যায়নের ভিত্তিতে কর্তৃপক্ষ আপনাকে স্থায়ী কর্মী হিসেবে অনুমোদন প্রদান করেছে। এখন থেকে আপনি হাসপাতালের নীতিমালা অনুযায়ী সকল নিয়মিত সুযোগ-সুবিধা প্রাপ্য হবেন।',
    closingEn: 'Congratulations and regards,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'অভিনন্দন ও শুভেচ্ছাসহ,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'EMPLOYMENT_VERIFICATION',
    category: 'EMPLOYMENT',
    labelEn: 'Employment Verification',
    labelBn: 'চাকরি প্রত্যয়নপত্র',
    requiresApproval: false,
    recipientHint: 'EMPLOYEE',
    titleEn: 'Employment Verification Certificate',
    titleBn: 'চাকরি প্রত্যয়নপত্র',
    subjectEn: 'To Whom It May Concern — Verification for {{employee_name}}',
    subjectBn: 'যাঁর নিকট প্রযোজ্য — {{employee_name}}-এর চাকরি প্রত্যয়ন',
    bodyEn:
      'This is to certify that {{employee_name}} (Employee ID: {{employee_id}}) is currently employed at {{hospital_name}} as {{designation}} in the {{department}} Department.\n\nThey have been serving with our institution since {{joining_date}}. This letter is issued on {{letter_date}} at the request of the employee for official verification purposes only and does not create any financial obligation on the hospital.',
    bodyBn:
      'এতদ্বারা প্রত্যয়ন করা যাচ্ছে যে, {{employee_name}} (কর্মী পরিচিতি: {{employee_id}}) বর্তমানে {{hospital_name}}-এর {{department}} বিভাগে {{designation}} পদে কর্মরত আছেন।\n\nতিনি {{joining_date}} তারিখ থেকে আমাদের প্রতিষ্ঠানে সেবা প্রদান করে আসছেন। এই প্রত্যয়নপত্রটি কর্মীর অনুরোধে কেবলমাত্র দাপ্তরিক যাচাইকরণের উদ্দেশ্যে {{letter_date}} তারিখে প্রদান করা হলো এবং এটি হাসপাতালের ওপর কোনো আর্থিক দায়বদ্ধতা সৃষ্টি করে না।',
    closingEn: 'Sincerely,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'বিনীত,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'EXPERIENCE_CERTIFICATE',
    category: 'EMPLOYMENT',
    labelEn: 'Experience Certificate',
    labelBn: 'অভিজ্ঞতার সনদপত্র',
    requiresApproval: true,
    recipientHint: 'EMPLOYEE',
    titleEn: 'Experience Certificate',
    titleBn: 'অভিজ্ঞতার সনদপত্র',
    subjectEn: 'Certification of work experience for {{employee_name}}',
    subjectBn: '{{employee_name}}-এর কর্মঅভিজ্ঞতার সনদপত্র',
    bodyEn:
      'This is to certify that {{employee_name}} (Employee ID: {{employee_id}}) served with {{hospital_name}} in the capacity of {{designation}} in the {{department}} Department from {{joining_date}} to {{last_working_day}}.\n\nDuring this tenure, they carried out their clinical and administrative responsibilities with professionalism, integrity, and dedication. We wish them every success in their future endeavors.',
    bodyBn:
      'এতদ্বারা প্রত্যয়ন করা যাচ্ছে যে, {{employee_name}} (কর্মী পরিচিতি: {{employee_id}}) {{joining_date}} তারিখ থেকে {{last_working_day}} তারিখ পর্যন্ত {{hospital_name}}-এর {{department}} বিভাগে {{designation}} পদে কর্মরত ছিলেন।\n\nতাঁর কর্মকালীন সময়ে তিনি পেশাদারিত্ব, সততা ও নিষ্ঠার সাথে তাঁর ক্লিনিক্যাল ও প্রশাসনিক দায়িত্ব পালন করেছেন। আমরা তাঁর ভবিষ্যৎ জীবনের সর্বাঙ্গীণ সাফল্য কামনা করি।',
    closingEn: 'For {{hospital_name}},\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: '{{hospital_name}}-এর পক্ষে,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'SERVICE_CERTIFICATE',
    category: 'EMPLOYMENT',
    labelEn: 'Service Certificate',
    labelBn: 'চাকরিকালীন সেবার সনদপত্র',
    requiresApproval: true,
    recipientHint: 'EMPLOYEE',
    titleEn: 'Service Certificate',
    titleBn: 'চাকরিকালীন সেবার সনদপত্র',
    subjectEn: 'Record of service — {{employee_id}}',
    subjectBn: 'চাকরিকালীন সেবার বিবরণী — {{employee_id}}',
    bodyEn:
      'This is to certify that {{employee_name}} (Employee ID: {{employee_id}}) has rendered service at {{hospital_name}} as {{designation}} in the {{department}} Department, having joined on {{joining_date}}.\n\nThis service certificate is issued from official Human Resources records on {{letter_date}} bearing reference {{reference_number}}.',
    bodyBn:
      'এতদ্বারা প্রত্যয়ন করা যাচ্ছে যে, {{employee_name}} (কর্মী পরিচিতি: {{employee_id}}) {{joining_date}} তারিখে যোগদান করে {{hospital_name}}-এর {{department}} বিভাগে {{designation}} পদে সেবা প্রদান করেছেন।\n\nমানবসম্পদ বিভাগের দাপ্তরিক নথির ভিত্তিতে {{letter_date}} তারিখে স্মারক নং {{reference_number}} মূলে এই সেবার সনদপত্র প্রদান করা হলো।',
    closingEn: 'Sincerely,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'বিনীত,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'SALARY_CERTIFICATE',
    category: 'COMPENSATION',
    labelEn: 'Salary Certificate',
    labelBn: 'বেতন প্রত্যয়নপত্র',
    requiresApproval: true,
    recipientHint: 'EMPLOYEE',
    titleEn: 'Salary Certificate',
    titleBn: 'বেতন প্রত্যয়নপত্র',
    subjectEn: 'Official salary confirmation for {{employee_name}}',
    subjectBn: '{{employee_name}}-এর বেতন প্রত্যয়ন প্রসঙ্গে',
    bodyEn:
      'This is to certify that {{employee_name}} (Employee ID: {{employee_id}}) is employed at {{hospital_name}} as {{designation}} in the {{department}} Department since {{joining_date}}.\n\nAs per our payroll records, their current monthly base salary is {{salary}} (subject to applicable tax and statutory deductions). This certificate is issued strictly for official verification upon the employee’s request.',
    bodyBn:
      'এতদ্বারা প্রত্যয়ন করা যাচ্ছে যে, {{employee_name}} (কর্মী পরিচিতি: {{employee_id}}) {{joining_date}} তারিখ থেকে {{hospital_name}}-এর {{department}} বিভাগে {{designation}} পদে কর্মরত আছেন।\n\nআমাদের বেতন-ভাতা নথি অনুযায়ী তাঁর বর্তমান মাসিক মূল বেতন {{salary}} (প্রযোজ্য কর ও বিধি মোতাবেক কর্তন সাপেক্ষে)। কর্মীর অনুরোধে কেবলমাত্র দাপ্তরিক যাচাইকরণের জন্য এই প্রত্যয়নপত্র প্রদান করা হলো।',
    closingEn: 'Sincerely,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'বিনীত,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'SALARY_INCREMENT',
    category: 'COMPENSATION',
    labelEn: 'Salary Increment',
    labelBn: 'বেতন বৃদ্ধি পত্র',
    requiresApproval: true,
    recipientHint: 'EMPLOYEE',
    titleEn: 'Salary Increment Letter',
    titleBn: 'বেতন বৃদ্ধি পত্র',
    subjectEn: 'Revision of compensation — {{employee_id}}',
    subjectBn: 'বেতন পুনর্নির্ধারণ প্রসঙ্গে — {{employee_id}}',
    bodyEn:
      'Dear {{employee_name}},\n\nIn recognition of your valuable contributions and consistent performance in the {{department}} Department, management is pleased to revise your monthly base compensation as {{designation}} (ID: {{employee_id}}) to {{salary}}, effective {{effective_date}}.\n\nPlease treat your compensation details as strictly confidential. We appreciate your continued commitment to {{hospital_name}}.',
    bodyBn:
      'প্রিয় {{employee_name}},\n\n{{department}} বিভাগে আপনার মূল্যবান অবদান ও ধারাবাহিক কর্মদক্ষতার স্বীকৃতিস্বরূপ কর্তৃপক্ষ আনন্দের সাথে {{designation}} (পরিচিতি: {{employee_id}}) পদে আপনার মাসিক মূল বেতন {{effective_date}} তারিখ থেকে {{salary}} হিসেবে পুনর্নির্ধারণ করেছে।\n\nঅনুগ্রহপূর্বক আপনার বেতন-ভাতা সংক্রান্ত তথ্য কঠোরভাবে গোপন রাখবেন। {{hospital_name}}-এর প্রতি আপনার অব্যাহত নিষ্ঠার জন্য আন্তরিক ধন্যবাদ।',
    closingEn: 'Best regards,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'শুভেচ্ছাসহ,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'PROMOTION_LETTER',
    category: 'COMPENSATION',
    labelEn: 'Promotion Letter',
    labelBn: 'পদোন্নতিপত্র',
    requiresApproval: true,
    recipientHint: 'EMPLOYEE',
    titleEn: 'Promotion Letter',
    titleBn: 'পদোন্নতিপত্র',
    subjectEn: 'Promotion to {{designation}} — {{employee_id}}',
    subjectBn: '{{designation}} পদে পদোন্নতি প্রসঙ্গে — {{employee_id}}',
    bodyEn:
      'Dear {{employee_name}},\n\nWe are delighted to inform you that, in recognition of your outstanding performance since {{joining_date}}, you have been promoted to the position of {{designation}} in the {{department}} Department at {{hospital_name}}, effective {{effective_date}}.\n\nYour revised monthly base compensation will be {{salary}}. We look forward to your leadership and continued excellence in your new role.',
    bodyBn:
      'প্রিয় {{employee_name}},\n\nআমরা অত্যন্ত আনন্দের সাথে জানাচ্ছি যে, {{joining_date}} তারিখ থেকে আপনার অসাধারণ কর্মদক্ষতার স্বীকৃতিস্বরূপ আপনাকে {{effective_date}} তারিখ থেকে {{hospital_name}}-এর {{department}} বিভাগে {{designation}} পদে পদোন্নতি প্রদান করা হয়েছে।\n\nআপনার পুনর্নির্ধারিত মাসিক মূল বেতন হবে {{salary}}। আপনার নতুন দায়িত্বে নেতৃত্ব ও ধারাবাহিক উৎকর্ষতা আমরা প্রত্যাশা করি।',
    closingEn: 'Congratulations,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'অভিনন্দনসহ,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'DEPARTMENT_TRANSFER',
    category: 'EMPLOYMENT',
    labelEn: 'Department Transfer',
    labelBn: 'বিভাগীয় বদলিপত্র',
    requiresApproval: true,
    recipientHint: 'EMPLOYEE',
    titleEn: 'Department Transfer Order',
    titleBn: 'বিভাগীয় বদলিপত্র',
    subjectEn: 'Transfer order for {{employee_name}} ({{employee_id}})',
    subjectBn: '{{employee_name}} ({{employee_id}})-এর বদলি আদেশ প্রসঙ্গে',
    bodyEn:
      'Dear {{employee_name}},\n\nDue to operational and clinical requirements at {{hospital_name}}, you are hereby transferred to the {{department}} Department as {{designation}}, effective {{effective_date}}.\n\nReason/Remarks: {{reason}}. Please ensure proper handover of ongoing responsibilities with your current unit head prior to reporting to your new department.',
    bodyBn:
      'প্রিয় {{employee_name}},\n\n{{hospital_name}}-এর প্রশাসনিক ও ক্লিনিক্যাল প্রয়োজনে আপনাকে {{effective_date}} তারিখ থেকে {{department}} বিভাগে {{designation}} পদে বদলি করা হলো।\n\nকারণ/মন্তব্য: {{reason}}। নতুন বিভাগে যোগদানের পূর্বে অনুগ্রহপূর্বক আপনার বর্তমান বিভাগীয় প্রধানের নিকট চলমান দায়িত্ব যথাযথভাবে হস্তান্তর করুন।',
    closingEn: 'By order of management,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'কর্তৃপক্ষের আদেশক্রমে,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'WARNING_LETTER',
    category: 'DISCIPLINARY',
    labelEn: 'Warning Letter',
    labelBn: 'সতর্কীকরণপত্র',
    requiresApproval: true,
    recipientHint: 'EMPLOYEE',
    titleEn: 'Official Warning Letter',
    titleBn: 'দাপ্তরিক সতর্কীকরণপত্র',
    subjectEn: 'Written warning — {{employee_id}}',
    subjectBn: 'লিখিত সতর্কীকরণ প্রসঙ্গে — {{employee_id}}',
    bodyEn:
      'Dear {{employee_name}},\n\nThis letter serves as a formal written warning regarding the following matter observed in your role as {{designation}} (ID: {{employee_id}}) in the {{department}} Department: {{reason}}.\n\nYou are advised to take immediate corrective action and adhere strictly to {{hospital_name}} policies and professional standards. Please note that a copy of this letter is placed in your personnel file, and any recurrence may lead to further disciplinary action.',
    bodyBn:
      'প্রিয় {{employee_name}},\n\n{{department}} বিভাগে {{designation}} (পরিচিতি: {{employee_id}}) পদে দায়িত্ব পালনকালে নিম্নলিখিত বিষয়ে আপনাকে আনুষ্ঠানিক লিখিত সতর্কতা প্রদান করা হচ্ছে: {{reason}}।\n\nআপনাকে অবিলম্বে সংশোধনমূলক পদক্ষেপ গ্রহণ করে {{hospital_name}}-এর নীতিমালা ও পেশাগত মানদণ্ড কঠোরভাবে মেনে চলার পরামর্শ দেওয়া হচ্ছে। এই পত্রের একটি অনুলিপি আপনার ব্যক্তিগত নথিতে সংরক্ষিত থাকবে এবং পুনরাবৃত্তি হলে পরবর্তী শাস্তিমূলক ব্যবস্থা গ্রহণ করা হতে পারে।',
    closingEn: 'Sincerely,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'বিনীত,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'SHOW_CAUSE_NOTICE',
    category: 'DISCIPLINARY',
    labelEn: 'Show Cause Notice',
    labelBn: 'কারণ দর্শানো নোটিশ',
    requiresApproval: true,
    recipientHint: 'EMPLOYEE',
    titleEn: 'Show Cause Notice',
    titleBn: 'কারণ দর্শানো নোটিশ',
    subjectEn: 'Show cause notice regarding {{reason}}',
    subjectBn: '{{reason}} বিষয়ে কারণ দর্শানো নোটিশ',
    bodyEn:
      'Dear {{employee_name}},\n\nIt has come to the attention of {{hospital_name}} management that while serving as {{designation}} (ID: {{employee_id}}) in the {{department}} Department, the following issue was reported: {{reason}}.\n\nYou are hereby required to submit a written explanation showing cause why disciplinary action should not be taken against you within {{notice_period}} of receiving this notice. Failure to respond within the stipulated time will result in an ex-parte decision per hospital service rules.',
    bodyBn:
      'প্রিয় {{employee_name}},\n\n{{hospital_name}} কর্তৃপক্ষের নজরে এসেছে যে, {{department}} বিভাগে {{designation}} (পরিচিতি: {{employee_id}}) পদে কর্মরত থাকাকালীন নিম্নোক্ত অভিযোগ উত্থাপিত হয়েছে: {{reason}}।\n\nএই নোটিশ প্রাপ্তির {{notice_period}}-এর মধ্যে আপনার বিরুদ্ধে কেন শাস্তিমূলক ব্যবস্থা গ্রহণ করা হবে না, তা লিখিতভাবে কারণ দর্শাতে নির্দেশ দেওয়া হলো। নির্ধারিত সময়ের মধ্যে জবাব না দিলে প্রতিষ্ঠানের চাকরির বিধি অনুযায়ী একতরফা সিদ্ধান্ত গ্রহণ করা হবে।',
    closingEn: 'By order of management,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'কর্তৃপক্ষের আদেশক্রমে,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'SUSPENSION_LETTER',
    category: 'DISCIPLINARY',
    labelEn: 'Suspension Letter',
    labelBn: 'সাময়িক বরখাস্তের আদেশ',
    requiresApproval: true,
    recipientHint: 'EMPLOYEE',
    titleEn: 'Notice of Temporary Suspension',
    titleBn: 'সাময়িক বরখাস্তের আদেশ',
    subjectEn: 'Temporary suspension pending inquiry — {{employee_id}}',
    subjectBn: 'তদন্ত সাপেক্ষে সাময়িক বরখাস্ত প্রসঙ্গে — {{employee_id}}',
    bodyEn:
      'Dear {{employee_name}},\n\nPending formal internal inquiry into {{reason}}, management notifies you of a proposed temporary suspension from duties as {{designation}} (ID: {{employee_id}}) in the {{department}} Department effective {{effective_date}}.\n\nNote: Issuing this document does not automatically alter your active employment status until executed by authorized Human Resources action per hospital policy.',
    bodyBn:
      'প্রিয় {{employee_name}},\n\n{{reason}} বিষয়ে আনুষ্ঠানিক অভ্যন্তরীণ তদন্ত সাপেক্ষে, {{department}} বিভাগে {{designation}} (পরিচিতি: {{employee_id}}) পদ থেকে {{effective_date}} তারিখ থেকে সাময়িক বরখাস্তের বিষয়টি জানানো হচ্ছে।\n\nবিশেষ দ্রষ্টব্য: এই পত্র ইস্যু করার ফলে স্বয়ংক্রিয়ভাবে আপনার চাকরির স্ট্যাটাস পরিবর্তিত হবে না; অনুমোদিত মানবসম্পদ কার্যক্রমের মাধ্যমেই তা পৃথকভাবে কার্যকর হবে।',
    closingEn: 'Sincerely,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'বিনীত,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'LEAVE_APPROVAL',
    category: 'EMPLOYMENT',
    labelEn: 'Leave Approval',
    labelBn: 'ছুটি মঞ্জুরপত্র',
    requiresApproval: false,
    recipientHint: 'EMPLOYEE',
    titleEn: 'Leave Approval Letter',
    titleBn: 'ছুটি মঞ্জুরপত্র',
    subjectEn: 'Approval of leave application — {{employee_id}}',
    subjectBn: 'ছুটির আবেদন মঞ্জুর প্রসঙ্গে — {{employee_id}}',
    bodyEn:
      'Dear {{employee_name}},\n\nWith reference to your leave application, we are pleased to inform you that your leave request as {{designation}} (ID: {{employee_id}}) in the {{department}} Department has been approved effective {{effective_date}}.\n\nReason/Type: {{reason}}. You are requested to resume duty promptly on the scheduled return date and coordinate duty handover with your department supervisor.',
    bodyBn:
      'প্রিয় {{employee_name}},\n\nআপনার ছুটির আবেদনের প্রেক্ষিতে জানানো যাচ্ছে যে, {{department}} বিভাগে {{designation}} (পরিচিতি: {{employee_id}}) হিসেবে আপনার ছুটি {{effective_date}} তারিখ থেকে মঞ্জুর করা হয়েছে।\n\nকারণ/ধরন: {{reason}}। নির্ধারিত তারিখে পুনরায় কর্মস্থলে যোগদান এবং বিভাগীয় তত্ত্বাবধায়কের সাথে দায়িত্ব সমন্বয় করার জন্য অনুরোধ করা হলো।',
    closingEn: 'Sincerely,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'বিনীত,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'NO_OBJECTION_CERTIFICATE',
    category: 'EMPLOYMENT',
    labelEn: 'No Objection Certificate',
    labelBn: 'অনাপত্তিপত্র (এনওসি)',
    requiresApproval: true,
    recipientHint: 'EMPLOYEE',
    titleEn: 'No Objection Certificate (NOC)',
    titleBn: 'অনাপত্তিপত্র (এনওসি)',
    subjectEn: 'No Objection Certificate for {{employee_name}}',
    subjectBn: '{{employee_name}}-এর অনাপত্তিপত্র',
    bodyEn:
      'This is to certify that {{hospital_name}} has no objection to {{employee_name}} (Employee ID: {{employee_id}}), currently working as {{designation}} in the {{department}} Department since {{joining_date}}, for the stated purpose: {{reason}}.\n\nThis NOC is valid subject to completion of assigned hospital duties and adherence to leave/service regulations.',
    bodyBn:
      'এতদ্বারা প্রত্যয়ন করা যাচ্ছে যে, {{hospital_name}}-এর {{department}} বিভাগে {{joining_date}} তারিখ থেকে {{designation}} পদে কর্মরত {{employee_name}} (পরিচিতি: {{employee_id}})-এর নিম্নোক্ত উদ্দেশ্যে {{hospital_name}}-এর কোনো আপত্তি নেই: {{reason}}।\n\nনির্ধারিত দায়িত্ব পালন ও প্রতিষ্ঠানের ছুটি/চাকরির বিধিমালা অনুসরণ সাপেক্ষে এই অনাপত্তিপত্রটি প্রযোজ্য হবে।',
    closingEn: 'Sincerely,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'বিনীত,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'RESIGNATION_ACCEPTANCE',
    category: 'SEPARATION',
    labelEn: 'Resignation Acceptance',
    labelBn: 'পদত্যাগপত্র গ্রহণপত্র',
    requiresApproval: true,
    recipientHint: 'EMPLOYEE',
    titleEn: 'Resignation Acceptance Letter',
    titleBn: 'পদত্যাগপত্র গ্রহণপত্র',
    subjectEn: 'Acceptance of resignation — {{employee_id}}',
    subjectBn: 'পদত্যাগপত্র গ্রহণ প্রসঙ্গে — {{employee_id}}',
    bodyEn:
      'Dear {{employee_name}},\n\nWith reference to your resignation notice, management accepts your resignation from the post of {{designation}} (ID: {{employee_id}}) in the {{department}} Department. Your expected last working day is {{last_working_day}} (notice period: {{notice_period}}).\n\nFinal settlement and release of experience certificates remain subject to formal departmental clearance. Note: Issuing this letter does not automatically change your employment status in the system.',
    bodyBn:
      'প্রিয় {{employee_name}},\n\nআপনার পদত্যাগপত্রের প্রেক্ষিতে কর্তৃপক্ষ {{department}} বিভাগে {{designation}} (পরিচিতি: {{employee_id}}) পদ থেকে আপনার পদত্যাগ গ্রহণ করছে। আপনার সম্ভাব্য শেষ কর্মদিবস {{last_working_day}} (নোটিশ মেয়াদ: {{notice_period}})।\n\nচূড়ান্ত হিসাব নিষ্পত্তি ও অভিজ্ঞতার সনদ প্রদান আনুষ্ঠানিক বিভাগীয় ছাড়পত্র সাপেক্ষে সম্পন্ন হবে। বিশেষ দ্রষ্টব্য: এই পত্র ইস্যু করা হলে সিস্টেমে স্বয়ংক্রিয়ভাবে আপনার চাকরির স্ট্যাটাস পরিবর্তিত হবে না।',
    closingEn: 'Best wishes,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'শুভকামনাসহ,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'TERMINATION_LETTER',
    category: 'SEPARATION',
    labelEn: 'Termination Letter',
    labelBn: 'চাকরি অবসানপত্র',
    requiresApproval: true,
    recipientHint: 'EMPLOYEE',
    titleEn: 'Notice of Termination of Employment',
    titleBn: 'চাকরি অবসানপত্র',
    subjectEn: 'Formal notice of employment termination — {{employee_id}}',
    subjectBn: 'চাকরি অবসানের আনুষ্ঠানিক বিজ্ঞপ্তি — {{employee_id}}',
    bodyEn:
      'Dear {{employee_name}},\n\nFollowing formal review by management, please be informed of the termination notice concerning your position as {{designation}} (Employee ID: {{employee_id}}) in the {{department}} Department at {{hospital_name}}.\n\nTermination Effective Date: {{termination_date}}\nLast Working Day: {{last_working_day}}\nNotice Period: {{notice_period}}\nReason: {{reason}}\n\nAll hospital property, access cards, and pending records must be returned during the departmental clearance process.\n\nIMPORTANT: Creation, approval, or issuance of this letter is separate from the system employment-status update and clearance workflow, which must be executed separately by authorized HR leadership.',
    bodyBn:
      'প্রিয় {{employee_name}},\n\nকর্তৃপক্ষের আনুষ্ঠানিক পর্যালোচনার ভিত্তিতে আপনাকে জানানো যাচ্ছে যে, {{hospital_name}}-এর {{department}} বিভাগে আপনার {{designation}} (কর্মী পরিচিতি: {{employee_id}}) পদের চাকরি অবসান সংক্রান্ত এই বিজ্ঞপ্তি প্রদান করা হলো।\n\nকার্যকর অবসানের তারিখ: {{termination_date}}\nশেষ কর্মদিবস: {{last_working_day}}\nনোটিশ মেয়াদ: {{notice_period}}\nকারণ: {{reason}}\n\nবিভাগীয় ছাড়পত্র প্রক্রিয়ার সময় হাসপাতালের সকল সম্পদ, পরিচয়পত্র ও সংশ্লিষ্ট নথিপত্র জমা প্রদান করতে হবে।\n\nগুরুত্বপূর্ণ: এই পত্র প্রস্তুত, অনুমোদন বা ইস্যু করা সিস্টেমে কর্মীর স্ট্যাটাস পরিবর্তনের থেকে সম্পূর্ণ পৃথক; অনুমোদিত মানবসম্পদ কর্তৃপক্ষ কর্তৃক স্ট্যাটাস পরিবর্তন ও ছাড়পত্র পৃথকভাবে সম্পন্ন করতে হবে।',
    closingEn: 'Sincerely,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'বিনীত,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'CONTRACT_RENEWAL',
    category: 'APPOINTMENT',
    labelEn: 'Contract Renewal',
    labelBn: 'চুক্তি নবায়নপত্র',
    requiresApproval: true,
    recipientHint: 'EMPLOYEE',
    titleEn: 'Contract Renewal Letter',
    titleBn: 'চুক্তি নবায়নপত্র',
    subjectEn: 'Renewal of employment contract — {{employee_id}}',
    subjectBn: 'চাকরির চুক্তি নবায়ন প্রসঙ্গে — {{employee_id}}',
    bodyEn:
      'Dear {{employee_name}},\n\nWe are pleased to inform you that your service contract with {{hospital_name}} as {{designation}} (ID: {{employee_id}}) in the {{department}} Department is renewed effective {{effective_date}} through {{end_date}}.\n\nYour monthly compensation remains {{salary}}, and all existing policies and confidentiality obligations continue in effect.',
    bodyBn:
      'প্রিয় {{employee_name}},\n\nআমরা আনন্দের সাথে জানাচ্ছি যে, {{hospital_name}}-এর {{department}} বিভাগে {{designation}} (পরিচিতি: {{employee_id}}) পদে আপনার চাকরির চুক্তি {{effective_date}} তারিখ থেকে {{end_date}} তারিখ পর্যন্ত নবায়ন করা হলো।\n\nআপনার মাসিক বেতন {{salary}} নির্ধারিত থাকবে এবং প্রতিষ্ঠানের বিদ্যমান সকল নীতিমালা ও গোপনীয়তা শর্তাবলি বলবৎ থাকবে।',
    closingEn: 'Sincerely,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'বিনীত,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'CONTRACT_EXPIRY_NOTICE',
    category: 'SEPARATION',
    labelEn: 'Contract Expiry Notice',
    labelBn: 'চুক্তির মেয়াদ সমাপ্তির নোটিশ',
    requiresApproval: true,
    recipientHint: 'EMPLOYEE',
    titleEn: 'Contract Expiry Notice',
    titleBn: 'চুক্তির মেয়াদ সমাপ্তির নোটিশ',
    subjectEn: 'Upcoming expiry of contract — {{employee_id}}',
    subjectBn: 'চুক্তির মেয়াদ সমাপ্তি প্রসঙ্গে — {{employee_id}}',
    bodyEn:
      'Dear {{employee_name}},\n\nThis is to remind you that your current employment contract as {{designation}} (ID: {{employee_id}}) in the {{department}} Department at {{hospital_name}} is scheduled to expire on {{end_date}} (notice period: {{notice_period}}).\n\nPlease contact Human Resources regarding renewal review or handover requirements prior to the expiry date.',
    bodyBn:
      'প্রিয় {{employee_name}},\n\nআপনাকে স্মরণ করিয়ে দেওয়া যাচ্ছে যে, {{hospital_name}}-এর {{department}} বিভাগে {{designation}} (পরিচিতি: {{employee_id}}) পদে আপনার বর্তমান চাকরির চুক্তির মেয়াদ {{end_date}} তারিখে সমাপ্ত হবে (নোটিশ মেয়াদ: {{notice_period}})।\n\nমেয়াদ শেষ হওয়ার পূর্বে নবায়ন পর্যালোচনা অথবা দায়িত্ব হস্তান্তর সংক্রান্ত বিষয়ে অনুগ্রহপূর্বক মানবসম্পদ বিভাগের সাথে যোগাযোগ করুন।',
    closingEn: 'Sincerely,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'বিনীত,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'RETIREMENT_LETTER',
    category: 'SEPARATION',
    labelEn: 'Retirement Letter',
    labelBn: 'অবসরগ্রহণপত্র',
    requiresApproval: true,
    recipientHint: 'EMPLOYEE',
    titleEn: 'Retirement Appreciation Letter',
    titleBn: 'অবসরগ্রহণপত্র',
    subjectEn: 'Retirement from service — {{employee_id}}',
    subjectBn: 'চাকরি থেকে অবসরগ্রহণ প্রসঙ্গে — {{employee_id}}',
    bodyEn:
      'Dear {{employee_name}},\n\nAs you prepare to retire from your role as {{designation}} (ID: {{employee_id}}) in the {{department}} Department effective {{last_working_day}}, {{hospital_name}} expresses heartfelt gratitude for your dedicated service since {{joining_date}}.\n\nWe wish you good health, peace, and fulfillment in your retirement.',
    bodyBn:
      'প্রিয় {{employee_name}},\n\n{{department}} বিভাগে {{designation}} (পরিচিতি: {{employee_id}}) পদ থেকে {{last_working_day}} তারিখে অবসরগ্রহণের প্রাক্কালে {{hospital_name}} {{joining_date}} তারিখ থেকে আপনার নিষ্ঠাপূর্ণ সেবার জন্য আন্তরিক কৃতজ্ঞতা প্রকাশ করছে।\n\nআমরা আপনার অবসর জীবনে সুস্বাস্থ্য, শান্তি ও সমৃদ্ধি কামনা করি।',
    closingEn: 'With deepest gratitude,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'গভীর কৃতজ্ঞতাসহ,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'RELIEVING_LETTER',
    category: 'SEPARATION',
    labelEn: 'Relieving Letter',
    labelBn: 'দায়িত্বমুক্তিপত্র (রিলিভিং লেটার)',
    requiresApproval: true,
    recipientHint: 'EMPLOYEE',
    titleEn: 'Relieving Letter',
    titleBn: 'দায়িত্বমুক্তিপত্র',
    subjectEn: 'Formal relieving from duties — {{employee_id}}',
    subjectBn: 'দায়িত্ব থেকে অব্যাহতি প্রসঙ্গে — {{employee_id}}',
    bodyEn:
      'Dear {{employee_name}},\n\nFurther to your separation formalities, you are formally relieved from your duties as {{designation}} (ID: {{employee_id}}) in the {{department}} Department at {{hospital_name}} effective the close of business on {{last_working_day}}.\n\nWe confirm that departmental clearance records have been reviewed and thank you for your service since {{joining_date}}.',
    bodyBn:
      'প্রিয় {{employee_name}},\n\nবিভাগীয় আনুষ্ঠানিকতা সম্পন্ন হওয়ার প্রেক্ষিতে আপনাকে {{last_working_day}} তারিখের কর্মদিবস শেষে {{hospital_name}}-এর {{department}} বিভাগে {{designation}} (পরিচিতি: {{employee_id}}) পদের দায়িত্ব থেকে আনুষ্ঠানিকভাবে অব্যাহতি প্রদান করা হলো।\n\n{{joining_date}} তারিখ থেকে আপনার সেবার জন্য আমরা আন্তরিক ধন্যবাদ জানাই।',
    closingEn: 'Sincerely,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'বিনীত,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'CLEARANCE_CERTIFICATE',
    category: 'SEPARATION',
    labelEn: 'Clearance Certificate',
    labelBn: 'ছাড়পত্র (ক্লিয়ারেন্স সার্টিফিকেট)',
    requiresApproval: true,
    recipientHint: 'EMPLOYEE',
    titleEn: 'No-Dues & Clearance Certificate',
    titleBn: 'বকেয়া-মুক্ত ও ছাড়পত্র',
    subjectEn: 'Full departmental clearance for {{employee_name}} ({{employee_id}})',
    subjectBn: '{{employee_name}} ({{employee_id}})-এর চূড়ান্ত ছাড়পত্র',
    bodyEn:
      'This is to certify that {{employee_name}} (Employee ID: {{employee_id}}), {{designation}} in the {{department}} Department, has completed all handover, IT access revocation, library/asset return, and finance settlement checks at {{hospital_name}} as of {{letter_date}}.\n\nRemarks: {{remarks}}. No outstanding dues remain pending against the employee.',
    bodyBn:
      'এতদ্বারা প্রত্যয়ন করা যাচ্ছে যে, {{hospital_name}}-এর {{department}} বিভাগের {{designation}} {{employee_name}} (কর্মী পরিচিতি: {{employee_id}}) {{letter_date}} তারিখ পর্যন্ত সকল দায়িত্ব হস্তান্তর, আইটি অ্যাক্সেস প্রত্যাহার, প্রতিষ্ঠানের সম্পদ ফেরত ও আর্থিক হিসাব নিষ্পত্তি সম্পন্ন করেছেন।\n\nমন্তব্য: {{remarks}}। কর্মীর নিকট হাসপাতালের কোনো বকেয়া পাওনা নেই।',
    closingEn: 'Verified by,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'যাচাইকারী,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'TRAINEE_APPOINTMENT_LETTER',
    category: 'TRAINEE',
    labelEn: 'Trainee Appointment Letter',
    labelBn: 'প্রশিক্ষণার্থী নিয়োগপত্র',
    requiresApproval: true,
    recipientHint: 'TRAINEE',
    titleEn: 'Trainee Appointment Letter',
    titleBn: 'প্রশিক্ষণার্থী নিয়োগপত্র',
    subjectEn: 'Enrollment in {{training_program}} — {{employee_id}}',
    subjectBn: '{{training_program}} প্রশিক্ষণ কর্মসূচিতে নিয়োগ প্রসঙ্গে — {{employee_id}}',
    bodyEn:
      'Dear {{employee_name}},\n\nWe are pleased to offer you enrollment as {{designation}} (Trainee ID: {{employee_id}}) in the {{department}} Department under the {{training_program}} program at {{hospital_name}}.\n\nTraining Period: {{joining_date}} to {{end_date}}\nMonthly Stipend: {{stipend}}\n\nYou will report to your assigned supervisor and abide by hospital clinical safety, patient privacy, and training attendance rules throughout your program.',
    bodyBn:
      'প্রিয় {{employee_name}},\n\nআমরা আনন্দের সাথে জানাচ্ছি যে, আপনাকে {{hospital_name}}-এর {{department}} বিভাগে "{{training_program}}" কর্মসূচির অধীনে {{designation}} (প্রশিক্ষণার্থী পরিচিতি: {{employee_id}}) হিসেবে অন্তর্ভুক্ত করা হয়েছে।\n\nপ্রশিক্ষণ মেয়াদ: {{joining_date}} থেকে {{end_date}}\nমাসিক ভাতা (স্টাইপেন্ড): {{stipend}}\n\nপুরো প্রশিক্ষণকালীন সময়ে আপনাকে নির্ধারিত তত্ত্বাবধায়কের অধীনে কাজ করতে হবে এবং হাসপাতালের ক্লিনিক্যাল নিরাপত্তা, রোগীর গোপনীয়তা ও উপস্থিতি নীতিমালা মেনে চলতে হবে।',
    closingEn: 'Welcome aboard,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'স্বাগতম ও শুভেচ্ছাসহ,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'TRAINEE_COMPLETION_CERTIFICATE',
    category: 'TRAINEE',
    labelEn: 'Trainee Completion Certificate',
    labelBn: 'প্রশিক্ষণ সমাপ্তি সনদপত্র',
    requiresApproval: true,
    recipientHint: 'TRAINEE',
    titleEn: 'Certificate of Training Completion',
    titleBn: 'প্রশিক্ষণ সমাপ্তি সনদপত্র',
    subjectEn: 'Successful completion of {{training_program}}',
    subjectBn: '{{training_program}} সফলভাবে সমাপ্তির সনদ',
    bodyEn:
      'This is to certify that {{employee_name}} (Trainee ID: {{employee_id}}) has successfully completed the {{training_program}} training program as {{designation}} in the {{department}} Department at {{hospital_name}} from {{joining_date}} to {{end_date}}.\n\nThroughout the training period, they demonstrated strong clinical learning, discipline, and professionalism. We wish them every success in their healthcare career.',
    bodyBn:
      'এতদ্বারা প্রত্যয়ন করা যাচ্ছে যে, {{employee_name}} (প্রশিক্ষণার্থী পরিচিতি: {{employee_id}}) {{joining_date}} তারিখ থেকে {{end_date}} তারিখ পর্যন্ত {{hospital_name}}-এর {{department}} বিভাগে {{designation}} হিসেবে "{{training_program}}" প্রশিক্ষণ কর্মসূচি সফলভাবে সম্পন্ন করেছেন।\n\nপুরো প্রশিক্ষণকালীন সময়ে তিনি উচ্চমানের ক্লিনিক্যাল দক্ষতা, শৃঙ্খলা ও পেশাদারিত্ব প্রদর্শন করেছেন। আমরা তাঁর স্বাস্থ্যসেবা ক্যারিয়ারের সর্বাঙ্গীণ সাফল্য কামনা করি।',
    closingEn: 'Authorized Signatory,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'অনুমোদিত স্বাক্ষরকারী,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'INTERNSHIP_CERTIFICATE',
    category: 'TRAINEE',
    labelEn: 'Internship Certificate',
    labelBn: 'ইন্টার্নশিপ সনদপত্র',
    requiresApproval: true,
    recipientHint: 'TRAINEE',
    titleEn: 'Internship Certificate',
    titleBn: 'ইন্টার্নশিপ সনদপত্র',
    subjectEn: 'Internship completion certification — {{employee_id}}',
    subjectBn: 'ইন্টার্নশিপ সমাপ্তির প্রত্যয়ন — {{employee_id}}',
    bodyEn:
      'This certifies that {{employee_name}} (ID: {{employee_id}}) completed an internship in the {{department}} Department at {{hospital_name}} under {{training_program}} from {{joining_date}} to {{end_date}}.\n\nDuring this internship, they actively assisted clinical teams, maintained exemplary conduct, and met all supervisor evaluation requirements.',
    bodyBn:
      'এতদ্বারা প্রত্যয়ন করা যাচ্ছে যে, {{employee_name}} (পরিচিতি: {{employee_id}}) {{joining_date}} তারিখ থেকে {{end_date}} তারিখ পর্যন্ত {{hospital_name}}-এর {{department}} বিভাগে "{{training_program}}"-এর আওতায় ইন্টার্নশিপ সম্পন্ন করেছেন।\n\nএই ইন্টার্নশিপকালে তিনি ক্লিনিক্যাল দলকে সক্রিয়ভাবে সহায়তা করেছেন, অনুকরণীয় আচরণ বজায় রেখেছেন এবং তত্ত্বাবধায়কের সকল মূল্যায়ন মানদণ্ড পূরণ করেছেন।',
    closingEn: 'Sincerely,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'বিনীত,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
  {
    docType: 'CUSTOM_HR_LETTER',
    category: 'OTHER',
    labelEn: 'Custom HR Letter',
    labelBn: 'কাস্টম এইচআর পত্র',
    requiresApproval: false,
    recipientHint: 'BOTH',
    titleEn: 'Official HR Communication',
    titleBn: 'দাপ্তরিক মানবসম্পদ পত্র',
    subjectEn: 'Official communication regarding {{employee_name}}',
    subjectBn: '{{employee_name}} সংক্রান্ত দাপ্তরিক পত্র',
    bodyEn:
      'Dear {{employee_name}},\n\nThis letter is issued on {{letter_date}} (Reference: {{reference_number}}) regarding your role as {{designation}} (ID: {{employee_id}}) in the {{department}} Department at {{hospital_name}}.\n\n{{reason}}\n\nPlease contact the Human Resources Department if you require any clarification.',
    bodyBn:
      'প্রিয় {{employee_name}},\n\n{{hospital_name}}-এর {{department}} বিভাগে আপনার {{designation}} (পরিচিতি: {{employee_id}}) পদ সংক্রান্ত এই দাপ্তরিক পত্র {{letter_date}} তারিখে (স্মারক নং: {{reference_number}}) প্রদান করা হলো।\n\n{{reason}}\n\nকোনো স্পষ্টীকরণের প্রয়োজন হলে অনুগ্রহপূর্বক মানবসম্পদ বিভাগের সাথে যোগাযোগ করুন।',
    closingEn: 'Sincerely,\n{{authorized_signatory}}\n{{signatory_designation}}',
    closingBn: 'বিনীত,\n{{authorized_signatory}}\n{{signatory_designation}}',
  },
];

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const BN_MONTHS = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
];

export function toBengaliDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function formatDateLocalized(
  dateInput: Date | string | null | undefined,
  lang: 'EN' | 'BN',
  localizeDigits = false,
): string {
  if (!dateInput) return '—';
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return '—';
  if (lang === 'BN') {
    const day = localizeDigits ? toBengaliDigits(d.getDate()) : String(d.getDate());
    const month = BN_MONTHS[d.getMonth()];
    const year = localizeDigits ? toBengaliDigits(d.getFullYear()) : String(d.getFullYear());
    return `${day} ${month}, ${year}`;
  }
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
}

export function formatMoneyLocalized(amount: number | null | undefined, lang: 'EN' | 'BN', localizeDigits = false): string {
  const num = Number(amount ?? 0);
  const formatted = num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (lang === 'BN') {
    const digits = localizeDigits ? toBengaliDigits(formatted) : formatted;
    return `৳${digits}`;
  }
  return `BDT ${formatted}`;
}

export function renderTemplateText(template: string, vars: Record<string, string>): string {
  return String(template ?? '').replace(/\{\{\s*([a-z_0-9]+)\s*\}\}/gi, (_match, key: string) => {
    const k = key.toLowerCase();
    return Object.prototype.hasOwnProperty.call(vars, k) ? vars[k] : `{{${k}}}`;
  });
}

let seededOnce = false;
export async function ensureDefaultHrTemplates(): Promise<void> {
  if (seededOnce) {
    const count = await prisma.hrDocumentTemplate.count();
    if (count >= HR_DOCUMENT_CATALOG.length) return;
  }
  const existing = await prisma.hrDocumentTemplate.findMany({ select: { docType: true } });
  const existingSet = new Set(existing.map((e) => e.docType));
  const missing = HR_DOCUMENT_CATALOG.filter((t) => !existingSet.has(t.docType));
  for (const t of missing) {
    await prisma.hrDocumentTemplate.create({
      data: {
        docType: t.docType,
        category: t.category,
        titleEn: t.titleEn,
        titleBn: t.titleBn,
        subjectEn: t.subjectEn,
        subjectBn: t.subjectBn,
        bodyEn: t.bodyEn,
        bodyBn: t.bodyBn,
        closingEn: t.closingEn,
        closingBn: t.closingBn,
        bilingualOrder: 'BN_FIRST',
        requiresApproval: t.requiresApproval,
        isActive: true,
        version: 1,
      },
    });
  }
  seededOnce = true;
}

export function getCatalogMeta(docType: string): HrTemplateSeed | undefined {
  return HR_DOCUMENT_CATALOG.find((c) => c.docType === docType);
}
