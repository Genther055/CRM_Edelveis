export type StaffDepartment =
  | 'Менеджери та юрист'
  | 'Дизайн'
  | 'Технологи'
  | 'Виробництво (друк / різка / рулонка)'
  | 'Палітурниця'
  | 'Бухгалтерія'
  | 'Склад і логістика';

export interface StaffMemberRecord {
  id: string;
  fullName: string;
  username: string;
  position: string;
  department: StaffDepartment;
  extraDepartment?: string;
  crmRole: 'admin' | 'manager' | 'operator';
}

/**
 * Актуальний штатний реєстр ТОВ «Альфа і Омега» / «Едельвейс і К» (43 співробітники)
 * Джерело: «Список працівників.pdf» (усі керівники/дирекція мають адмін-доступ).
 */
export const STAFF_ROSTER: StaffMemberRecord[] = [
  // Дизайн (5)
  { id: 'emp-01', fullName: 'Бабій Владислав', username: 'babii_v', position: 'Дизайнер', department: 'Дизайн', extraDepartment: 'рулонка', crmRole: 'manager' },
  { id: 'emp-02', fullName: 'Колесніченко Денис Сергійович', username: 'kolesnichenko_d', position: 'Дизайнер', department: 'Дизайн', crmRole: 'manager' },
  { id: 'emp-03', fullName: 'Плеканчук Дарина Олександрівна', username: 'plekanchuk_d', position: 'Дизайнер', department: 'Дизайн', crmRole: 'manager' },
  { id: 'emp-04', fullName: 'Спиця Наталія Володимирівна', username: 'spytsia_n', position: 'Дизайнер', department: 'Дизайн', crmRole: 'manager' },
  { id: 'emp-05', fullName: 'Фаренюк Альона Анатоліївна', username: 'fareniuk_a', position: 'Дизайнер', department: 'Дизайн', crmRole: 'manager' },

  // Менеджери та юрист (7)
  { id: 'emp-06', fullName: 'Нетребич Людмила Анатоліївна', username: 'netrebych_l', position: 'Менеджер', department: 'Менеджери та юрист', crmRole: 'manager' },
  { id: 'emp-07', fullName: 'Олефіренко Катерина Петрівна', username: 'olefirenko_k', position: 'Менеджер', department: 'Менеджери та юрист', crmRole: 'manager' },
  { id: 'emp-08', fullName: 'Пилипенко Ярослава', username: 'pylypenko_y', position: 'Менеджер', department: 'Менеджери та юрист', extraDepartment: 'рулонка', crmRole: 'manager' },
  { id: 'emp-09', fullName: 'Постоюк Тетяна Олександрівна', username: 'postoiuk_t', position: 'Менеджер', department: 'Менеджери та юрист', crmRole: 'manager' },
  { id: 'emp-10', fullName: 'Ратушняк Олександра Сергіївна', username: 'ratushniak_o', position: 'Менеджер', department: 'Менеджери та юрист', extraDepartment: 'логістика', crmRole: 'manager' },
  { id: 'emp-11', fullName: 'Соловйова Тамара Анатоліївна', username: 'soloviova_t', position: 'Менеджер', department: 'Менеджери та юрист', crmRole: 'manager' },
  { id: 'emp-12', fullName: 'Дончик Марина Петрівна', username: 'donchyk_m', position: 'Юрист', department: 'Менеджери та юрист', crmRole: 'manager' },

  // Технологи (3)
  { id: 'emp-13', fullName: 'Іванюк Вадим Олександрович', username: 'ivaniuk_v', position: 'Технолог', department: 'Технологи', extraDepartment: 'рулонка', crmRole: 'manager' },
  { id: 'emp-14', fullName: 'Костенюк Наталія Анатоліївна', username: 'kosteniuk_n', position: 'Технолог', department: 'Технологи', crmRole: 'manager' },
  { id: 'emp-15', fullName: 'Тимчишин Артур', username: 'tymchyshyn_a', position: 'Технолог', department: 'Технологи', crmRole: 'manager' },

  // Бухгалтерія (3)
  { id: 'emp-16', fullName: 'Бальзан М.В.', username: 'balzan_m', position: 'Бухгалтер', department: 'Бухгалтерія', crmRole: 'admin' },
  { id: 'emp-17', fullName: 'Дробович Н.І.', username: 'drobovych_n', position: 'Бухгалтер', department: 'Бухгалтерія', crmRole: 'admin' },
  { id: 'emp-18', fullName: 'Петрик М.А.', username: 'petryk_m', position: 'Бухгалтер', department: 'Бухгалтерія', crmRole: 'admin' },

  // Виробництво — друк, різка, рулонка (9)
  { id: 'emp-19', fullName: 'Шиндирук В.Д.', username: 'shyndyruk_v', position: 'Рулонка (керівник напряму)', department: 'Виробництво (друк / різка / рулонка)', extraDepartment: 'рулонка', crmRole: 'admin' },
  { id: 'emp-20', fullName: 'Перегончук Роман О.', username: 'perehonchuk_r', position: 'Оператор виробництва (рулонка)', department: 'Виробництво (друк / різка / рулонка)', extraDepartment: 'рулонка', crmRole: 'operator' },
  { id: 'emp-21', fullName: 'Бурдига Тарас Сергійович', username: 'burdyha_t', position: 'Друкар', department: 'Виробництво (друк / різка / рулонка)', crmRole: 'operator' },
  { id: 'emp-22', fullName: 'Горобчук Геннадій Вікторович', username: 'horobchuk_h', position: 'Друкар', department: 'Виробництво (друк / різка / рулонка)', crmRole: 'operator' },
  { id: 'emp-23', fullName: 'Кириленко О.В.', username: 'kyrylenko_o', position: 'Друкар', department: 'Виробництво (друк / різка / рулонка)', crmRole: 'operator' },
  { id: 'emp-24', fullName: 'Колесніченко Євгеній Сергійович', username: 'kolesnichenko_y', position: 'Друкар', department: 'Виробництво (друк / різка / рулонка)', crmRole: 'operator' },
  { id: 'emp-25', fullName: 'Молдаховський Олександр Віталійович', username: 'moldakhovskyi_o', position: 'Друкар', department: 'Виробництво (друк / різка / рулонка)', crmRole: 'operator' },
  { id: 'emp-26', fullName: 'Чернов В.О.', username: 'chernov_v', position: 'Друкар', department: 'Виробництво (друк / різка / рулонка)', crmRole: 'operator' },
  { id: 'emp-27', fullName: 'Маркович Олександр Михайлович', username: 'markovych_o', position: 'Різальник паперу', department: 'Виробництво (друк / різка / рулонка)', crmRole: 'operator' },

  // Палітурниця (10)
  { id: 'emp-28', fullName: 'Бойчук Ганна Андріївна', username: 'boichuk_h', position: 'Палітурниця', department: 'Палітурниця', crmRole: 'operator' },
  { id: 'emp-29', fullName: 'Бондар Ольга Іванівна', username: 'bondar_o', position: 'Палітурниця', department: 'Палітурниця', crmRole: 'operator' },
  { id: 'emp-30', fullName: 'Бондаренко Оксана Олександрівна', username: 'bondarenko_o', position: 'Палітурниця', department: 'Палітурниця', crmRole: 'operator' },
  { id: 'emp-31', fullName: 'Гаврилюк Ірина Борисівна', username: 'havryliuk_i', position: 'Палітурниця', department: 'Палітурниця', crmRole: 'operator' },
  { id: 'emp-32', fullName: 'Забіяка Світлана Василівна', username: 'zabiiaka_s', position: 'Палітурниця', department: 'Палітурниця', crmRole: 'operator' },
  { id: 'emp-33', fullName: 'Зубко Галина Миколаївна', username: 'zubko_h', position: 'Палітурниця', department: 'Палітурниця', crmRole: 'operator' },
  { id: 'emp-34', fullName: 'Одажий Інна', username: 'odazhyi_i', position: 'Палітурниця', department: 'Палітурниця', crmRole: 'operator' },
  { id: 'emp-35', fullName: 'Савченко Антоніна Володимирівна', username: 'savchenko_a', position: 'Палітурниця', department: 'Палітурниця', crmRole: 'operator' },
  { id: 'emp-36', fullName: 'Стасенко Ірина Леонідівна', username: 'stasenko_i', position: 'Палітурниця', department: 'Палітурниця', crmRole: 'operator' },
  { id: 'emp-37', fullName: 'Тадля Ольга Миколаївна', username: 'tadlia_o', position: 'Палітурниця', department: 'Палітурниця', crmRole: 'operator' },

  // Склад і логістика (6)
  { id: 'emp-38', fullName: 'Мороз Віталій Іванович', username: 'moroz_v', position: 'Завідувач складу', department: 'Склад і логістика', crmRole: 'manager' },
  { id: 'emp-39', fullName: 'Козаченко Юрій В.', username: 'kozachenko_y', position: 'Комірник', department: 'Склад і логістика', crmRole: 'operator' },
  { id: 'emp-40', fullName: 'Постоюк Сергій Анатолійович', username: 'postoiuk_s', position: 'Комірник', department: 'Склад і логістика', crmRole: 'operator' },
  { id: 'emp-41', fullName: 'Горобець Олександр Ігорович', username: 'horobets_o', position: 'Водій', department: 'Склад і логістика', crmRole: 'operator' },
  { id: 'emp-42', fullName: 'Островський Микола Віталійович', username: 'ostrovskyi_m', position: 'Водій', department: 'Склад і логістика', crmRole: 'operator' },
  { id: 'emp-43', fullName: 'Коваль Луїза Іванівна', username: 'koval_l', position: 'Прибиральниця', department: 'Склад і логістика', crmRole: 'operator' }
];

export const STAFF_DEPARTMENTS: StaffDepartment[] = [
  'Менеджери та юрист',
  'Дизайн',
  'Технологи',
  'Виробництво (друк / різка / рулонка)',
  'Палітурниця',
  'Бухгалтерія',
  'Склад і логістика'
];
