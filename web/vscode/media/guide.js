var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// core/guide-extension.js
var guide_extension_exports = {};
__export(guide_extension_exports, {
  guide: () => guide,
  setLanguage: () => setLanguage
});
module.exports = __toCommonJS(guide_extension_exports);

// core/i18n.js
var language = "en";
var setLanguage = (l) => {
  language = l in TEXT ? l : "en";
};
var getLanguage = () => language;
var TEXT = {
  en: {
    tab_lab: "Lab",
    tab_practice: "Practice",
    tab_class: "For teachers",
    tab_get: "Get the app",
    language: "Language",
    lab_title: "Draw what this line does to memory",
    lab_intro: "Write C on the left. Step through it, or stop at any line and draw what will happen before you see it.",
    sample: "Example program",
    own: "My own program",
    stdin: "Input for scanf (one value per line)",
    follow: "Follow a file",
    following: "Following {name}. Save it in any editor and this page updates.",
    unfollow: "Stop following",
    step: "Step {n} of {all}",
    prev: "Back",
    next: "Next",
    first: "First step",
    last: "Last step",
    play: "Play",
    pause: "Pause",
    addresses: "Show addresses",
    draw: "Draw this line",
    cannot_draw: "Go to a line that stays inside this function. Then you can draw what it does.",
    about_to: "Line {line} is about to run",
    ended: "The program has finished",
    stopped: "The program crashed at line {line}",
    limit_steps: "Stopped after {n} steps. Try smaller numbers to see the rest.",
    limit_time: "This program runs too long. It may have a loop that never ends.",
    needs_input: "The program is waiting for input. Type it in the box below the code.",
    output: "Printed so far",
    nothing_printed: "Nothing printed yet",
    cannot_run: "Line {line}: {message}",
    cannot_run_title: "This program cannot run yet",
    globals: "Global variables",
    no_vars: "no variables yet",
    bytes: "{n} bytes",
    block_line: "{n} bytes, made at line {line}",
    block_freed: "{n} bytes, freed at line {line}",
    block_leak: "{n} bytes, never freed",
    more: "{n} in total",
    empty_memory: "Nothing in memory yet",
    drawing: "What will memory look like after this line?",
    drawing_help: "Drag from a pointer box to where its arrow should go. Click any box to change its value. If the line changes nothing, just press Check.",
    check: "Check my drawing",
    cancel: "Stop drawing",
    reset: "Start again",
    show: "Show the real memory",
    hint: "Give me a hint",
    go_on: "Go on",
    value_of: "Value of {name}",
    arrow_of: "Where does {name} point?",
    set: "Set",
    close: "Close",
    not_set: "Not set (?)",
    to_null: "NULL",
    to_freed: "Freed memory",
    to_copy: "A new copy of the array",
    one_byte: "1 byte further",
    outside_box: "Outside the array",
    empty_box: "{name} (box is empty)",
    right: "Correct. This is exactly what the line does.",
    wrong_one: "One box is not right yet.",
    wrong_many: "{n} boxes are not right yet.",
    your_line: "Your drawing is correct for a different line",
    your_nothing: "In your drawing, this line changes nothing.",
    the_line: "The line in the program is",
    your_drawing: "Your drawing",
    real_memory: "Real memory",
    difference: "{name}: you drew {said}, really {real}",
    nothing: "nothing",
    new_block: "This line also makes the heap block {name}.",
    problem: "Memory problem",
    problems: "Memory problems",
    trace_back: "How it happened",
    no_problems: "No memory mistakes found in this run.",
    at_line: "line {line}",
    at_end: "at the end",
    task_draw: "Draw memory after the marked line",
    task_write: "Write the line that does this",
    before: "Before",
    after: "After",
    your_code: "Your line of C",
    try_line: "Try it",
    another: "Next task",
    task_idea: "Idea: {idea}",
    write_right: "Correct. Your line gives exactly this memory.",
    write_wrong: "Not yet. This is what your line does:",
    write_crash: "With this line the program does not get to the next line.",
    write_empty: "Write one line of C first.",
    write_much: "Write only the one line: no braces or comments.",
    shown_answer: "The line was",
    practice_title: "Practice the ideas that trip people up",
    practice_intro: "Every task is a new program. Ideas you get wrong come back more often.",
    progress: "Your progress",
    right_of: "{right} of {all} right",
    not_tried: "not tried",
    clear: "Clear my progress",
    class_title: "See which idea your class has wrong",
    class_intro: "Each student copies a short code from their Practice page. Paste the codes here, one per line. They hold only counts: no names and no programs.",
    class_codes: "Class codes",
    class_sample: "Show an example class",
    class_clear: "Remove all",
    class_file: "Open a file of codes",
    class_example: "Example data, made up to show how this looks.",
    class_none: "Paste at least one code to see your class.",
    class_bad: "{n} lines are not class codes, so they were left out.",
    class_first: "Teach this first: {idea}",
    class_share: "{wrong} of {all} answers were wrong.",
    class_idea: "Idea",
    class_all: "Whole class",
    class_student: "Student {n}",
    class_low: "none wrong",
    class_high: "all wrong",
    class_empty: "Not tried",
    class_hover: "{wrong} of {all} answers wrong",
    my_code: "My class code",
    my_code_help: "Give this to your teacher. It holds only how many tasks you got right and wrong.",
    copy: "Copy",
    copied: "Copied",
    copy_failed: "Select the text and copy it",
    get_title: "Use it anywhere you write C or Python",
    get_intro: "The same engine runs in all of them, on your own computer. Your programs are never sent anywhere.",
    get_web: "In the browser",
    get_web_text: "Nothing to install. Works on phones too.",
    get_web_go: "Open the lab",
    get_file: "One offline file",
    get_file_text: "The whole app in a single HTML file. Copy it to a lab computer or a pen drive and open it. No internet or compiler needed.",
    get_file_go: "Download the file",
    get_ext: "VS Code extension",
    get_ext_text: "Draws the C or Python file you are editing, beside your code. It also underlines memory mistakes. Works in VS Code and editors built on it.",
    get_ext_go: "Download the extension",
    get_ext_how: "In VS Code: Extensions, then the … menu, then Install from VSIX.",
    get_any: "Any other editor",
    get_any_text: "In Chrome or Edge, press Follow a file in the lab and choose your .c or .py file. Each time you save in Code::Blocks, IDLE or any other editor, the picture updates.",
    get_install: "Install as an app",
    in_folder: "You will find this in the project’s downloads folder.",
    guide: "Guide: suggest code while I type",
    guide_list: "Suggested code",
    fix_title: "Did you mean this line?",
    fix_titles: "Did you mean these lines?",
    fix_yours: "Your line",
    fix_maybe: "Maybe",
    fix_or: "Or",
    fix_add: "Add this",
    fix_remove: "This line is not needed.",
    fix_remove_go: "Remove it",
    fix_use: "Use this line",
    fix_all: "Use all {n}",
    fix_runs: "We ran it: with this change, the mistake is gone and the program runs.",
    fix_runs_all: "We ran it: with these changes, the mistakes are gone and the program runs.",
    fix_left: "This helps, but another mistake is left at line {line}.",
    more_5: "It finds small slips",
    more_5_text: "A missing bracket, a wrong spelling, = for ==. It shows the line you probably meant, after running the program with it.",
    more_6: "It guides you while you type",
    more_6_text: "Tick Guide above the code. A list offers your own names and whole lines that fit your program.",
    more_title: "It does more than show memory",
    more_1: "It checks your idea first",
    more_1_text: "You draw what a line will do before you see it. Fifteen common wrong ideas are recognised by name: seven for C and eight for Python.",
    more_2: "It names the line you drew",
    more_2_text: "A wrong picture is the right picture for some other line of code. PointerLens finds that line, and runs it to be sure.",
    more_3: "It goes back to the cause",
    more_3_text: "A crash often starts many lines earlier. Every memory mistake comes with the steps that led to it.",
    more_4: "It asks the other way round",
    more_4_text: "You see memory before and after. You write the line of code between them, and any line that works is accepted.",
    checked: "Checked against GDB and Python",
    checked_text: "The C engine was compared with the real GDB debugger on 32 programs. All 737 steps matched: every variable, arrow and heap block. The Python engine was compared with real Python 3.13 in the same way: 44 programs, 899 steps and 112 lines of small expressions, all the same.",
    limits: "It runs the C and Python that first courses use. C: pointers, arrays, structs, functions, strings and the heap, but not files, goto or programs in several files. Python: lists, dictionaries, sets, functions, classes, exceptions and comprehensions, but not files, generators, decorators or modules other than math, random and copy. Simple Python values are drawn inside the box to keep the picture small; in Python they are objects too. The feedback comes from fixed rules, not from AI.",
    footer: "PointerLens, a course project on C and Python memory.",
    value_copy_moves_pointer: "*p = … moves the arrow",
    value_copy_moves_pointer_1: "Look at the * in front of {p}. Does it speak about {p}, or about the box {p} points to?",
    value_copy_moves_pointer_2: "*{p} means “the box that {p} points to”. This line writes a value into that box. The arrow of {p} stays where it is.",
    pointer_copy_copies_value: "p = q copies the value",
    pointer_copy_copies_value_1: "There is no * in front of {p}. So what does the line change: {p} itself, or the box it points to?",
    pointer_copy_copies_value_2: "Without a *, this line changes {p} itself. Its arrow moves to a new place. The values in the boxes stay the same.",
    call_changes_arguments: "A function changes my variables",
    call_changes_arguments_1: "What does {f} receive: your variables, or copies of their values?",
    call_changes_arguments_2: "{f} works on its own copies. When it ends, the copies are gone and {names} did not change. To change them, pass their addresses with &.",
    free_sets_null: "free(p) makes p NULL",
    free_sets_null_1: "free gets a copy of {p}. Can it change {p} itself?",
    free_sets_null_2: "free gives the block back, but {p} still holds the old address. It now points to freed memory. Write {p} = NULL yourself to be safe.",
    plus_one_is_one_byte: "p + 1 moves one byte",
    plus_one_is_one_byte_1: "How many bytes does one box of this array take?",
    plus_one_is_one_byte_2: "Adding 1 to a pointer moves it by one whole box, not one byte. Here one box is {size} bytes.",
    new_pointer_is_null: "A new pointer is NULL",
    new_pointer_is_null_1: "Did any line give {p} a value yet?",
    new_pointer_is_null_2: "C does not set local variables for you. {p} holds whatever was in that memory before, so it can point anywhere. It is NULL only if you write that.",
    array_is_copied: "p = arr copies the array",
    array_is_copied_1: "{p} is one pointer. Can a whole array fit in it?",
    array_is_copied_2: "The name {a} gives the address of its first box. So {p} points to {a}[0]. There is still only one array.",
    other_1: "Read the line aloud. Which one thing does it change?",
    other_2: "Compare the boxes that are different with your drawing.",
    p_null_pointer: "{name} is NULL here, so there is no box to use.",
    p_wild_pointer: "{name} was never set, so it points to a random place.",
    p_use_after_free: "{name} points to memory that was already freed.",
    p_use_after_return: "{name} points to a variable of a function that has ended.",
    p_out_of_bounds: "{name} is outside the array. The array has {length} boxes, numbered 0 to {last}, but this uses number {index}.",
    p_uninitialised: "{name} is used before it gets a value.",
    p_double_free: "{name} was already freed. Freeing it again stops the program.",
    p_invalid_free: "{name} does not point to the start of a heap block, so it cannot be freed.",
    p_leak: "{name} was never freed ({size} bytes).",
    p_write_to_text: '{name} points to text in quotes, and that text cannot be changed. Use an array: char s[] = "…";',
    p_divide_by_zero: "{name} is 0, and C cannot divide by zero.",
    p_overflow: "{name} is too big for {type}, so the result is wrong.",
    p_printf_type: "{name} is {type}, but {format} expects something else.",
    p_printf_missing: "{name} has fewer values than its text asks for.",
    p_scanf_ampersand: "scanf needs the address: write &{name}.",
    p_scanf_type: "{name} does not fit {format}: it points to {type}.",
    p_deep_recursion: "{name} calls itself too many times. Check the case where it should stop.",
    p_stack_full: "{name} is too big for the stack.",
    p_bad_address: "{name} points to memory that this program does not own.",
    p_bad_call: "This function pointer does not point to a function.",
    p_bad_array_size: "The size of {name} is {size}, which cannot work.",
    p_assert_failed: "assert({name}) was false.",
    e_made: "The heap block is made",
    e_freed: "free gives the block back",
    e_used: "The program uses it",
    e_freed_again: "free is called again",
    e_lost: "The last pointer to it is lost",
    e_never_freed: "The program ends without free",
    e_became_null: "It becomes NULL",
    e_became_zero: "It becomes 0",
    e_declared: "It is declared",
    e_moved: "The pointer moves here",
    e_outside: "The program goes outside",
    e_kept: "The address is kept",
    w_assign_in_condition: "This condition uses = (store). Did you mean == (compare)?",
    w_number_to_pointer: "A number is stored in a pointer. Did you mean to use & or *?",
    w_pointer_to_number: "An address is stored in a number. Did you forget a *?",
    w_pointer_types: "These two pointer types do not match.",
    w_no_return: "This function should return a value, but it can reach its end without return.",
    w_empty_return: "This return gives no value, but the function promises one.",
    w_sizeof_parameter: "An array parameter is really a pointer, so sizeof gives 8.",
    w_scanf_ampersand: "scanf needs & before this variable.",
    a_no_variable: "There is no box called {word}.",
    a_not_number: "{word} is not a number that fits here.",
    a_not_char: "{word} is not one character.",
    follow_help: "Choose the C file you are working on",
    follow_none: "Open a C or Python file and run “PointerLens: Draw memory” to see it here.",
    code_language: "Programming language",
    main_program: "Main program",
    new_object: "a new object",
    new_object_box: "made by this line",
    add_box: "add a box",
    no_box: "no box",
    remove_box: "Remove this box",
    new_key: "Key of the new box in {name}",
    new_attribute: "Name of the new box in {name}",
    value_example: "5  'text'  None",
    or_arrow: "or an arrow to",
    py_items: "{n} items, made at line {line}",
    py_parts: "{n} parts, made at line {line}",
    lab_intro_py: "Write Python on the left. Step through it, or stop at any line and draw what will happen before you see it.",
    stdin_py: "Input for input() (one answer per line)",
    drawing_help_py: "Drag from a box to the object its arrow should point to, or click a box to change it. Press + to add a box to an object. If the line changes nothing, just press Check.",
    new_block_py: "This line makes the new object {name}.",
    problem_py: "Error",
    problems_py: "Errors",
    no_problems_py: "No errors in this run.",
    your_code_py: "Your line of Python",
    write_empty_py: "Write one line of Python first.",
    write_much_py: "Write only the one line, without a comment.",
    follow_help_py: "Choose the Python file you are working on",
    py_assign_copies: "b = a copies the list",
    py_assign_copies_1: "The right side is only {a}. Does that line make anything new?",
    py_assign_copies_2: "= never copies an object. {b} now points to the same object as {a}, so a change through one name is seen through the other. For a copy, write {b} = {a}.copy()",
    py_names_stay_linked: "After b = a, the names stay tied",
    py_names_stay_linked_1: "Which name is on the left of the =? Is {b} there too?",
    py_names_stay_linked_2: "= moves only the name on its left. {a} gets a new value. {b} keeps the value it had.",
    py_plus_changes_old: "a = a + […] changes the old list",
    py_plus_changes_old_1: "The right side runs first. Does it change the old object, or make another one?",
    py_plus_changes_old_2: "The right side makes a new object, and then {a} points to it. Any other name still points to the old object, which did not change.",
    py_plus_equal_makes_new: "append and += make a new list",
    py_plus_equal_makes_new_1: "Does this line make a list, or change the one that {a} points to?",
    py_plus_equal_makes_new_2: "This line changes the object that is already there. {a} still points to the same object, and so does every other name that shared it.",
    py_method_returns_list: "sort() gives the list back",
    py_method_returns_list_1: "{f}() changes {a}. What does it give back?",
    py_method_returns_list_2: "{f}() changes the object itself and returns None. So {b} is None now. Write {a}.{f}(…) alone on its line.",
    py_call_changes_name: "A function changes my names",
    py_call_changes_name_1: "Inside {f}, = gives a new value to a name. Whose name is it?",
    py_call_changes_name_2: "{f} has its own names. Giving one of them a new value does not touch {name} here. To get the result back, use return.",
    py_call_copies_list: "A function gets a copy of my list",
    py_call_copies_list_1: "Look at what {f} receives. Is it a copy, or an arrow to the same object as {name}?",
    py_call_copies_list_2: "{f} gets an arrow to the same object as {name}. It changed that object, so {name} shows the change too.",
    py_default_is_fresh: "A default list is new in every call",
    py_default_is_fresh_1: "When does Python make the default list: at every call, or once at def?",
    py_default_is_fresh_2: "Python makes the default object once, when def runs. Every call of {f} without that argument uses the same one. Use None as the default and make the list inside.",
    py_help_index: "It has {size} items, numbered 0 to {last}, but this uses number {index}.",
    py_help_empty: "It has no items, so there is nothing to take.",
    py_help_KeyError: "The dictionary has no such key. Check with in, or use get().",
    py_help_NameError: "Nothing has been stored in {name} yet. Check the spelling, and that a line above gives it a value.",
    py_help_UnboundLocalError: "This function stores into {name}, so {name} is its own name here, and it has no value yet. Pass the value in, or write global {name}.",
    py_help_none: "{name} is None here. Did a function end without return, or did you store the result of append or sort?",
    py_help_ZeroDivisionError: "The value after the division sign is 0.",
    py_help_join: "Text and numbers cannot be joined with +. Use str(…) or an f-string.",
    py_help_arguments: "Compare this call with the def line.",
    py_help_AttributeError: "Check the spelling, and what kind of object it is.",
    py_help_ValueError: "The kind of value is right, but this value does not work here.",
    py_help_RecursionError: "The function calls itself too many times. Check the case where it should stop. (This page stops at 330 calls, Python at about 1000.)",
    py_help_AssertionError: "The condition after assert was false.",
    py_help_ModuleNotFoundError: "This page knows only math, random and copy.",
    e_py_made: "The object is made",
    e_py_changed: "The object is changed for the last time",
    e_py_became_none: "It becomes None",
    e_py_got_value: "It gets this value",
    w_py_mutable_default: "This default is made only once, at def. All calls share it.",
    w_py_compare_only: "This line compares and throws the answer away. Did you mean = ?",
    w_py_is_literal: "is asks “the same object?”. To compare values, use ==.",
    w_py_method_none: "This method changes the list and returns None, so the name gets None.",
    a_no_object: "There is no object called {word}.",
    a_not_value: "{word} is not one simple value. Write a number, a text in quotes, True, False or None.",
    a_needs_quotes: "Put text in quotes, like '{word}'. For a name, use the arrows below.",
    a_not_name: "{word} cannot be a name.",
    a_same_key: "There is already a box for {word}."
  },
  mr: {
    tab_lab: "लॅब",
    tab_practice: "सराव",
    tab_class: "शिक्षकांसाठी",
    tab_get: "अ‍ॅप घ्या",
    language: "भाषा",
    lab_title: "ही ओळ मेमरीत काय करेल ते काढा",
    lab_intro: "डावीकडे C प्रोग्राम लिहा. एक एक ओळ चालवून पाहा, किंवा कुठल्याही ओळीवर थांबून काय होईल ते आधी स्वतः काढा.",
    sample: "उदाहरण प्रोग्राम",
    own: "माझा प्रोग्राम",
    stdin: "scanf साठी इनपुट (एका ओळीत एक)",
    follow: "फाइल जोडा",
    following: "{name} जोडली आहे. कुठल्याही एडिटरमध्ये सेव्ह करा, हे पान बदलेल.",
    unfollow: "फाइल सोडा",
    step: "पायरी {n} / {all}",
    prev: "मागे",
    next: "पुढे",
    first: "पहिली पायरी",
    last: "शेवटची पायरी",
    play: "चालवा",
    pause: "थांबवा",
    addresses: "पत्ते दाखवा",
    draw: "ही ओळ काढा",
    cannot_draw: "याच फंक्शनमध्ये राहणाऱ्या ओळीवर जा. मग ती काय करते ते काढता येईल.",
    about_to: "आता ओळ {line} चालणार आहे",
    ended: "प्रोग्राम संपला",
    stopped: "ओळ {line} वर प्रोग्राम बंद पडला",
    limit_steps: "{n} पायऱ्यांनंतर थांबवले. पुढचे पाहण्यासाठी लहान संख्या वापरा.",
    limit_time: "हा प्रोग्राम खूप वेळ चालतो. कदाचित एखादा लूप संपत नाही.",
    needs_input: "प्रोग्राम इनपुटची वाट पाहत आहे. कोडखालच्या चौकटीत लिहा.",
    output: "आतापर्यंतचे आउटपुट",
    nothing_printed: "अजून काही छापले नाही",
    cannot_run: "ओळ {line}: {message}",
    cannot_run_title: "हा प्रोग्राम अजून चालू शकत नाही",
    globals: "ग्लोबल व्हेरिएबल्स",
    no_vars: "अजून व्हेरिएबल नाही",
    bytes: "{n} बाइट",
    block_line: "{n} बाइट, ओळ {line} वर तयार",
    block_freed: "{n} बाइट, ओळ {line} वर free केले",
    block_leak: "{n} बाइट, कधीच free केले नाही",
    more: "एकूण {n}",
    empty_memory: "मेमरीत अजून काही नाही",
    drawing: "या ओळीनंतर मेमरी कशी दिसेल?",
    drawing_help: "पॉइंटरच्या चौकटीपासून बाण ओढून योग्य जागी न्या. किंमत बदलण्यासाठी चौकटीवर क्लिक करा. काहीच बदलत नसेल तर थेट तपासा.",
    check: "माझे चित्र तपासा",
    cancel: "काढणे थांबवा",
    reset: "पुन्हा सुरू करा",
    show: "खरी मेमरी दाखवा",
    hint: "मला सूचना द्या",
    go_on: "पुढे जा",
    value_of: "{name} ची किंमत",
    arrow_of: "{name} चा बाण कुठे जातो?",
    set: "ठेवा",
    close: "बंद करा",
    not_set: "किंमत नाही (?)",
    to_null: "NULL",
    to_freed: "free केलेली मेमरी",
    to_copy: "अ‍ॅरेची नवीन प्रत",
    one_byte: "1 बाइट पुढे",
    outside_box: "अ‍ॅरेच्या बाहेर",
    empty_box: "{name} (चौकट रिकामी आहे)",
    right: "बरोबर. ही ओळ नेमके हेच करते.",
    wrong_one: "एक चौकट अजून चुकली आहे.",
    wrong_many: "{n} चौकटी अजून चुकल्या आहेत.",
    your_line: "तुमचे चित्र दुसऱ्या ओळीसाठी बरोबर आहे",
    your_nothing: "तुमच्या चित्रात ही ओळ काहीच बदलत नाही.",
    the_line: "प्रोग्राममधली ओळ आहे",
    your_drawing: "तुमचे चित्र",
    real_memory: "खरी मेमरी",
    difference: "{name}: तुम्ही काढले {said}, खरे आहे {real}",
    nothing: "काही नाही",
    new_block: "ही ओळ {name} हा heap ब्लॉकही तयार करते.",
    problem: "मेमरीची चूक",
    problems: "मेमरीच्या चुका",
    trace_back: "हे कसे घडले",
    no_problems: "या वेळी मेमरीची चूक सापडली नाही.",
    at_line: "ओळ {line}",
    at_end: "शेवटी",
    task_draw: "खूण केलेल्या ओळीनंतरची मेमरी काढा",
    task_write: "असे करणारी ओळ लिहा",
    before: "आधी",
    after: "नंतर",
    your_code: "तुमची C ची ओळ",
    try_line: "चालवून पाहा",
    another: "पुढचा प्रश्न",
    task_idea: "कल्पना: {idea}",
    write_right: "बरोबर. तुमच्या ओळीने नेमकी हीच मेमरी मिळते.",
    write_wrong: "अजून नाही. तुमची ओळ असे करते:",
    write_crash: "या ओळीमुळे प्रोग्राम पुढच्या ओळीवर पोहोचत नाही.",
    write_empty: "आधी C ची एक ओळ लिहा.",
    write_much: "फक्त एक ओळ लिहा. कंस किंवा कॉमेंट नको.",
    shown_answer: "ओळ ही होती",
    practice_title: "नेहमी चुकणाऱ्या कल्पनांचा सराव करा",
    practice_intro: "प्रत्येक प्रश्नात नवीन प्रोग्राम असतो. चुकलेल्या कल्पना पुन्हा पुन्हा येतात.",
    progress: "तुमची प्रगती",
    right_of: "{all} पैकी {right} बरोबर",
    not_tried: "अजून केले नाही",
    clear: "प्रगती पुसा",
    class_title: "वर्गाची कोणती कल्पना चुकते ते पाहा",
    class_intro: "प्रत्येक विद्यार्थी सराव पानावरून एक छोटा कोड कॉपी करतो. ते कोड इथे टाका, एका ओळीत एक. त्यात फक्त संख्या असतात: नाव किंवा प्रोग्राम नसतो.",
    class_codes: "वर्ग कोड",
    class_sample: "नमुना वर्ग दाखवा",
    class_clear: "सगळे काढा",
    class_file: "कोडची फाइल उघडा",
    class_example: "ही नमुना माहिती आहे. ती खरी नाही.",
    class_none: "वर्ग पाहण्यासाठी किमान एक कोड टाका.",
    class_bad: "{n} ओळी वर्ग कोड नाहीत, म्हणून त्या घेतल्या नाहीत.",
    class_first: "हे आधी शिकवा: {idea}",
    class_share: "{all} पैकी {wrong} उत्तरे चुकली.",
    class_idea: "कल्पना",
    class_all: "पूर्ण वर्ग",
    class_student: "विद्यार्थी {n}",
    class_low: "एकही चूक नाही",
    class_high: "सगळे चूक",
    class_empty: "केले नाही",
    class_hover: "{all} पैकी {wrong} उत्तरे चुकली",
    my_code: "माझा वर्ग कोड",
    my_code_help: "हा कोड शिक्षकांना द्या. त्यात फक्त किती बरोबर आणि किती चूक एवढेच असते.",
    copy: "कॉपी करा",
    copied: "कॉपी झाले",
    copy_failed: "मजकूर निवडून कॉपी करा",
    get_title: "जिथे C किंवा Python लिहिता तिथे वापरा",
    get_intro: "सगळीकडे तेच इंजिन तुमच्याच संगणकावर चालते. तुमचे प्रोग्राम कुठेही पाठवले जात नाहीत.",
    get_web: "ब्राउझरमध्ये",
    get_web_text: "काही इन्स्टॉल करायची गरज नाही. फोनवरही चालते.",
    get_web_go: "लॅब उघडा",
    get_file: "एक ऑफलाइन फाइल",
    get_file_text: "पूर्ण अ‍ॅप एका HTML फाइलमध्ये. लॅबच्या संगणकावर किंवा पेन ड्राइव्हवर कॉपी करून उघडा. इंटरनेट किंवा कंपायलर लागत नाही.",
    get_file_go: "फाइल डाउनलोड करा",
    get_ext: "VS Code एक्स्टेन्शन",
    get_ext_text: "तुम्ही लिहीत असलेली C किंवा Python फाइल कोडशेजारी काढून दाखवते. मेमरीच्या चुकांखाली रेघ ओढते. VS Code आणि त्यावर बनलेल्या एडिटरमध्ये चालते.",
    get_ext_go: "एक्स्टेन्शन डाउनलोड करा",
    get_ext_how: "VS Code मध्ये: Extensions, मग … मेनू, मग Install from VSIX.",
    get_any: "इतर कुठलाही एडिटर",
    get_any_text: "Chrome किंवा Edge मध्ये लॅबमधले “फाइल जोडा” दाबा आणि .c किंवा .py फाइल निवडा. Code::Blocks, IDLE किंवा इतर एडिटरमध्ये सेव्ह केले की चित्र बदलते.",
    get_install: "अ‍ॅप म्हणून इन्स्टॉल करा",
    in_folder: "हे प्रोजेक्टच्या downloads फोल्डरमध्ये आहे.",
    guide: "मार्गदर्शक: लिहिताना कोड सुचवा",
    guide_list: "सुचवलेला कोड",
    fix_title: "तुम्हाला ही ओळ लिहायची होती का?",
    fix_titles: "तुम्हाला या ओळी लिहायच्या होत्या का?",
    fix_yours: "तुमची ओळ",
    fix_maybe: "कदाचित",
    fix_or: "किंवा",
    fix_add: "हे जोडा",
    fix_remove: "ही ओळ नको आहे.",
    fix_remove_go: "काढून टाका",
    fix_use: "ही ओळ वापरा",
    fix_all: "सर्व {n} वापरा",
    fix_runs: "आम्ही चालवून पाहिले: या बदलाने चूक जाते आणि प्रोग्राम चालतो.",
    fix_runs_all: "आम्ही चालवून पाहिले: या बदलांनी चुका जातात आणि प्रोग्राम चालतो.",
    fix_left: "याने मदत होते, पण ओळ {line} वर अजून एक चूक आहे.",
    more_5: "छोट्या चुका शोधते",
    more_5_text: "राहिलेला कंस, चुकलेले स्पेलिंग, == ऐवजी =. प्रोग्राम चालवून पाहून, तुम्हाला कोणती ओळ लिहायची होती ते दाखवते.",
    more_6: "लिहिताना मार्ग दाखवते",
    more_6_text: "कोडच्या वर असलेल्या मार्गदर्शक वर खूण करा. तुमची नावे आणि तुमच्या प्रोग्रामला जुळणाऱ्या पूर्ण ओळी यादीत दिसतात.",
    more_title: "हे फक्त मेमरी दाखवत नाही",
    more_1: "आधी तुमची कल्पना तपासते",
    more_1_text: "ओळ काय करेल ते पाहण्याआधी तुम्ही काढता. नेहमीच्या पंधरा चुकीच्या कल्पना ओळखल्या जातात: C च्या सात आणि Python च्या आठ.",
    more_2: "तुम्ही काढलेली ओळ सांगते",
    more_2_text: "चुकीचे चित्र कोडच्या दुसऱ्या एखाद्या ओळीसाठी बरोबर असते. PointerLens ती ओळ शोधते आणि चालवून खात्री करते.",
    more_3: "मूळ कारणापर्यंत जाते",
    more_3_text: "चूक बऱ्याचदा अनेक ओळी आधी सुरू होते. प्रत्येक चुकीसोबत ती कशी घडली ते दिसते.",
    more_4: "उलटा प्रश्न विचारते",
    more_4_text: "आधीची आणि नंतरची मेमरी दिसते. मधली ओळ तुम्ही लिहिता. चालणारी कुठलीही ओळ मान्य होते.",
    checked: "GDB आणि Python सोबत तपासले",
    checked_text: "C इंजिनची तुलना खऱ्या GDB डीबगरशी 32 प्रोग्रामवर केली. सर्व 737 पायऱ्या जुळल्या: प्रत्येक व्हेरिएबल, बाण आणि heap ब्लॉक. Python इंजिनची तुलना खऱ्या Python 3.13 शी तशीच केली: 44 प्रोग्राम, 899 पायऱ्या आणि एक्स्प्रेशनच्या 112 ओळी, सगळे सारखे.",
    limits: "पहिल्या अभ्यासक्रमातले C आणि Python चालते. C: पॉइंटर, अ‍ॅरे, struct, फंक्शन, स्ट्रिंग आणि heap; पण फाइल्स, goto आणि अनेक फाइल्सचे प्रोग्राम नाहीत. Python: list, dictionary, set, फंक्शन, class, exception आणि comprehension; पण फाइल्स, generator, decorator आणि math, random, copy सोडून इतर module नाहीत. चित्र लहान राहावे म्हणून साध्या Python किमती चौकटीतच दाखवल्या आहेत; Python मध्ये त्याही ऑब्जेक्ट असतात. उत्तरे ठरलेल्या नियमांवरून येतात, AI वरून नाही.",
    footer: "PointerLens, C आणि Python मेमरीवरचा कोर्स प्रोजेक्ट.",
    value_copy_moves_pointer: "*p = … ने बाण हलतो",
    value_copy_moves_pointer_1: "{p} च्या आधीचा * पाहा. तो {p} बद्दल आहे, की {p} ज्या चौकटीकडे दाखवतो तिच्याबद्दल?",
    value_copy_moves_pointer_2: "*{p} म्हणजे “{p} ज्या चौकटीकडे दाखवतो ती चौकट”. ही ओळ त्या चौकटीत किंमत लिहिते. {p} चा बाण तिथेच राहतो.",
    pointer_copy_copies_value: "p = q ने किंमत कॉपी होते",
    pointer_copy_copies_value_1: "{p} च्या आधी * नाही. मग ही ओळ काय बदलते: {p} स्वतः, की तो दाखवतो ती चौकट?",
    pointer_copy_copies_value_2: "* नसल्यामुळे ही ओळ {p} लाच बदलते. त्याचा बाण नवीन जागी जातो. चौकटींमधल्या किमती तशाच राहतात.",
    call_changes_arguments: "फंक्शन माझी व्हेरिएबल्स बदलते",
    call_changes_arguments_1: "{f} ला काय मिळते: तुमची व्हेरिएबल्स, की त्यांच्या किमतींच्या प्रती?",
    call_changes_arguments_2: "{f} स्वतःच्या प्रतींवर काम करते. ते संपले की प्रती नाहीशा होतात आणि {names} बदलत नाहीत. बदलायचे असेल तर & वापरून पत्ते पाठवा.",
    free_sets_null: "free(p) ने p NULL होतो",
    free_sets_null_1: "free ला {p} ची प्रत मिळते. ते {p} लाच बदलू शकते का?",
    free_sets_null_2: "free ब्लॉक परत देते, पण {p} मध्ये जुनाच पत्ता राहतो. आता तो free केलेल्या मेमरीकडे दाखवतो. सुरक्षिततेसाठी स्वतः {p} = NULL लिहा.",
    plus_one_is_one_byte: "p + 1 एक बाइट हलतो",
    plus_one_is_one_byte_1: "या अ‍ॅरेची एक चौकट किती बाइटची आहे?",
    plus_one_is_one_byte_2: "पॉइंटरमध्ये 1 मिळवला की तो एक पूर्ण चौकट पुढे जातो, एक बाइट नाही. इथे एक चौकट {size} बाइटची आहे.",
    new_pointer_is_null: "नवीन पॉइंटर NULL असतो",
    new_pointer_is_null_1: "आतापर्यंत कुठल्या ओळीने {p} ला किंमत दिली आहे का?",
    new_pointer_is_null_2: "C लोकल व्हेरिएबलला आपोआप किंमत देत नाही. {p} मध्ये त्या जागी आधी जे होते तेच असते, म्हणून तो कुठेही दाखवू शकतो. तुम्ही लिहिले तरच तो NULL असतो.",
    array_is_copied: "p = arr ने अ‍ॅरे कॉपी होतो",
    array_is_copied_1: "{p} हा एकच पॉइंटर आहे. त्यात पूर्ण अ‍ॅरे मावेल का?",
    array_is_copied_2: "{a} हे नाव पहिल्या चौकटीचा पत्ता देते. म्हणून {p} हा {a}[0] कडे दाखवतो. अ‍ॅरे एकच राहतो.",
    other_1: "ओळ मोठ्याने वाचा. ती कोणती एक गोष्ट बदलते?",
    other_2: "वेगळ्या असलेल्या चौकटी तुमच्या चित्राशी ताडून पाहा.",
    p_null_pointer: "इथे {name} NULL आहे, त्यामुळे वापरायला चौकटच नाही.",
    p_wild_pointer: "{name} ला किंमत दिलीच नाही, म्हणून तो कुठेही दाखवतो.",
    p_use_after_free: "{name} आधीच free केलेल्या मेमरीकडे दाखवतो.",
    p_use_after_return: "{name} संपलेल्या फंक्शनच्या व्हेरिएबलकडे दाखवतो.",
    p_out_of_bounds: "{name} अ‍ॅरेच्या बाहेर आहे. अ‍ॅरेत {length} चौकटी आहेत, क्रमांक 0 ते {last}, पण इथे क्रमांक {index} वापरला आहे.",
    p_uninitialised: "{name} ला किंमत देण्याआधीच वापरले आहे.",
    p_double_free: "{name} आधीच free केले आहे. पुन्हा free केल्याने प्रोग्राम बंद पडतो.",
    p_invalid_free: "{name} heap ब्लॉकच्या सुरुवातीकडे दाखवत नाही, म्हणून ते free करता येत नाही.",
    p_leak: "{name} कधीच free केले नाही ({size} बाइट).",
    p_write_to_text: '{name} अवतरणातल्या मजकुराकडे दाखवतो. तो मजकूर बदलता येत नाही. अ‍ॅरे वापरा: char s[] = "…";',
    p_divide_by_zero: "{name} ची किंमत 0 आहे आणि शून्याने भागता येत नाही.",
    p_overflow: "{name} ही किंमत {type} मध्ये मावत नाही, म्हणून उत्तर चुकते.",
    p_printf_type: "{name} हा {type} आहे, पण {format} ला वेगळे हवे आहे.",
    p_printf_missing: "{name} ला मजकुरात सांगितल्यापेक्षा कमी किमती दिल्या आहेत.",
    p_scanf_ampersand: "scanf ला पत्ता हवा: &{name} लिहा.",
    p_scanf_type: "{name} हे {format} शी जुळत नाही: तो {type} कडे दाखवतो.",
    p_deep_recursion: "{name} स्वतःला खूप वेळा बोलावते. ते कुठे थांबायला हवे ते तपासा.",
    p_stack_full: "{name} स्टॅकसाठी खूप मोठे आहे.",
    p_bad_address: "{name} या प्रोग्रामच्या नसलेल्या मेमरीकडे दाखवतो.",
    p_bad_call: "हा फंक्शन पॉइंटर फंक्शनकडे दाखवत नाही.",
    p_bad_array_size: "{name} चा आकार {size} आहे. तो चालत नाही.",
    p_assert_failed: "assert({name}) खोटे निघाले.",
    e_made: "heap ब्लॉक तयार होतो",
    e_freed: "free ब्लॉक परत देते",
    e_used: "प्रोग्राम ते वापरतो",
    e_freed_again: "free पुन्हा बोलावले जाते",
    e_lost: "त्याचा शेवटचा पॉइंटर हरवतो",
    e_never_freed: "free न करता प्रोग्राम संपतो",
    e_became_null: "ते NULL होते",
    e_became_zero: "ते 0 होते",
    e_declared: "ते घोषित होते",
    e_moved: "पॉइंटर इथे हलतो",
    e_outside: "प्रोग्राम अ‍ॅरेबाहेर जातो",
    e_kept: "पत्ता ठेवला जातो",
    w_assign_in_condition: "या अटीत = (ठेवा) आहे. == (तुलना) हवे होते का?",
    w_number_to_pointer: "पॉइंटरमध्ये संख्या ठेवली आहे. & किंवा * हवे होते का?",
    w_pointer_to_number: "संख्येत पत्ता ठेवला आहे. * विसरलात का?",
    w_pointer_types: "हे दोन पॉइंटर प्रकार जुळत नाहीत.",
    w_no_return: "या फंक्शनने किंमत परत द्यायला हवी, पण ते return शिवाय संपू शकते.",
    w_empty_return: "हा return किंमत देत नाही, पण फंक्शनला ती द्यायची आहे.",
    w_sizeof_parameter: "अ‍ॅरे पॅरामीटर खरे तर पॉइंटर असतो, म्हणून sizeof 8 देते.",
    w_scanf_ampersand: "scanf ला या व्हेरिएबलआधी & हवे.",
    a_no_variable: "{word} नावाची चौकट नाही.",
    a_not_number: "{word} ही इथे बसणारी संख्या नाही.",
    a_not_char: "{word} हे एक अक्षर नाही.",
    follow_help: "तुम्ही लिहीत असलेली C फाइल निवडा",
    follow_none: "C किंवा Python फाइल उघडा आणि “PointerLens: Draw memory” चालवा.",
    code_language: "प्रोग्रामिंग भाषा",
    main_program: "मुख्य प्रोग्राम",
    new_object: "नवीन ऑब्जेक्ट",
    new_object_box: "या ओळीने तयार केलेले",
    add_box: "चौकट जोडा",
    no_box: "चौकट नाही",
    remove_box: "ही चौकट काढा",
    new_key: "{name} मधल्या नवीन चौकटीची key",
    new_attribute: "{name} मधल्या नवीन चौकटीचे नाव",
    value_example: "5  'text'  None",
    or_arrow: "किंवा बाण इकडे",
    py_items: "{n} किमती, ओळ {line} वर तयार",
    py_parts: "{n} भाग, ओळ {line} वर तयार",
    lab_intro_py: "डावीकडे Python प्रोग्राम लिहा. एक एक ओळ चालवून पाहा, किंवा कुठल्याही ओळीवर थांबून काय होईल ते आधी स्वतः काढा.",
    stdin_py: "input() साठी इनपुट (एका ओळीत एक)",
    drawing_help_py: "चौकटीपासून बाण ओढून योग्य ऑब्जेक्टवर न्या, किंवा चौकटीवर क्लिक करून ती बदला. ऑब्जेक्टमध्ये चौकट जोडण्यासाठी + दाबा. काहीच बदलत नसेल तर थेट तपासा.",
    new_block_py: "ही ओळ {name} हे नवीन ऑब्जेक्ट तयार करते.",
    problem_py: "चूक",
    problems_py: "चुका",
    no_problems_py: "या वेळी चूक आली नाही.",
    your_code_py: "तुमची Python ची ओळ",
    write_empty_py: "आधी Python ची एक ओळ लिहा.",
    write_much_py: "फक्त एक ओळ लिहा. कॉमेंट नको.",
    follow_help_py: "तुम्ही लिहीत असलेली Python फाइल निवडा",
    py_assign_copies: "b = a ने list कॉपी होते",
    py_assign_copies_1: "उजवीकडे फक्त {a} आहे. ही ओळ काही नवीन तयार करते का?",
    py_assign_copies_2: "= कधीच ऑब्जेक्ट कॉपी करत नाही. {b} आता {a} च्याच ऑब्जेक्टकडे दाखवतो, म्हणून एका नावाने केलेला बदल दुसऱ्यातही दिसतो. प्रत हवी असेल तर {b} = {a}.copy() लिहा.",
    py_names_stay_linked: "b = a नंतर नावे जोडलेली राहतात",
    py_names_stay_linked_1: "= च्या डावीकडे कोणते नाव आहे? तिथे {b} पण आहे का?",
    py_names_stay_linked_2: "= फक्त डावीकडचे नाव हलवते. {a} ला नवीन किंमत मिळते. {b} ची किंमत तशीच राहते.",
    py_plus_changes_old: "a = a + […] ने जुनी list बदलते",
    py_plus_changes_old_1: "उजवी बाजू आधी चालते. ती जुने ऑब्जेक्ट बदलते, की दुसरे तयार करते?",
    py_plus_changes_old_2: "उजवी बाजू नवीन ऑब्जेक्ट तयार करते आणि मग {a} त्याकडे दाखवतो. इतर नावे जुन्याच ऑब्जेक्टकडे दाखवतात, आणि ते बदललेले नाही.",
    py_plus_equal_makes_new: "append आणि += नवीन list तयार करतात",
    py_plus_equal_makes_new_1: "ही ओळ नवीन list तयार करते, की {a} ज्याकडे दाखवतो ती बदलते?",
    py_plus_equal_makes_new_2: "ही ओळ आधीपासून असलेले ऑब्जेक्टच बदलते. {a} त्याच ऑब्जेक्टकडे दाखवतो, आणि ते वापरणारी इतर नावेही.",
    py_method_returns_list: "sort() list परत देते",
    py_method_returns_list_1: "{f}() ने {a} बदलते. ते परत काय देते?",
    py_method_returns_list_2: "{f}() ऑब्जेक्टच बदलते आणि None परत देते. म्हणून आता {b} None आहे. {a}.{f}(…) एकटेच त्याच्या ओळीत लिहा.",
    py_call_changes_name: "फंक्शन माझी नावे बदलते",
    py_call_changes_name_1: "{f} मध्ये = एका नावाला नवीन किंमत देते. ते नाव कोणाचे आहे?",
    py_call_changes_name_2: "{f} ची स्वतःची नावे असतात. त्यांना नवीन किंमत दिली तरी इथले {name} बदलत नाही. उत्तर परत मिळवायला return वापरा.",
    py_call_copies_list: "फंक्शनला माझ्या list ची प्रत मिळते",
    py_call_copies_list_1: "{f} ला काय मिळते ते पाहा. ती प्रत आहे, की {name} च्याच ऑब्जेक्टकडे जाणारा बाण?",
    py_call_copies_list_2: "{f} ला {name} च्याच ऑब्जेक्टकडे जाणारा बाण मिळतो. त्याने ते ऑब्जेक्ट बदलले, म्हणून {name} मध्येही बदल दिसतो.",
    py_default_is_fresh: "डिफॉल्ट list प्रत्येक वेळी नवीन असते",
    py_default_is_fresh_1: "Python डिफॉल्ट list कधी तयार करते: प्रत्येक वेळी, की def चालते तेव्हा एकदाच?",
    py_default_is_fresh_2: "def चालते तेव्हा Python डिफॉल्ट ऑब्जेक्ट एकदाच तयार करते. ती किंमत न देता {f} बोलावले की तेच वापरले जाते. डिफॉल्ट None ठेवा आणि list आत तयार करा.",
    py_help_index: "त्यात {size} किमती आहेत, क्रमांक 0 ते {last}, पण इथे क्रमांक {index} वापरला आहे.",
    py_help_empty: "त्यात एकही किंमत नाही, म्हणून घेण्यासारखे काही नाही.",
    py_help_KeyError: "dictionary मध्ये अशी key नाही. in ने तपासा किंवा get() वापरा.",
    py_help_NameError: "{name} मध्ये अजून काहीच ठेवलेले नाही. स्पेलिंग तपासा, आणि वरची एखादी ओळ त्याला किंमत देते का ते पाहा.",
    py_help_UnboundLocalError: "हे फंक्शन {name} मध्ये किंमत ठेवते, म्हणून इथे {name} हे त्याचे स्वतःचे नाव आहे, आणि त्याला अजून किंमत नाही. किंमत पाठवा, किंवा global {name} लिहा.",
    py_help_none: "इथे {name} None आहे. एखादे फंक्शन return शिवाय संपले का, की append किंवा sort चे उत्तर ठेवले?",
    py_help_ZeroDivisionError: "भागाकाराच्या चिन्हानंतरची किंमत 0 आहे.",
    py_help_join: "मजकूर आणि संख्या + ने जोडता येत नाहीत. str(…) किंवा f-string वापरा.",
    py_help_arguments: "हा कॉल def च्या ओळीशी ताडून पाहा.",
    py_help_AttributeError: "स्पेलिंग तपासा, आणि ते कोणत्या प्रकारचे ऑब्जेक्ट आहे ते पाहा.",
    py_help_ValueError: "किमतीचा प्रकार बरोबर आहे, पण ही किंमत इथे चालत नाही.",
    py_help_RecursionError: "फंक्शन स्वतःला खूप वेळा बोलावते. ते कुठे थांबायला हवे ते तपासा. (हे पान 330 कॉलवर थांबते, Python साधारण 1000 वर.)",
    py_help_AssertionError: "assert नंतरची अट खोटी निघाली.",
    py_help_ModuleNotFoundError: "या पानाला फक्त math, random आणि copy माहीत आहेत.",
    e_py_made: "ऑब्जेक्ट तयार होते",
    e_py_changed: "ऑब्जेक्ट शेवटचे बदलते",
    e_py_became_none: "ते None होते",
    e_py_got_value: "त्याला ही किंमत मिळते",
    w_py_mutable_default: "हा डिफॉल्ट def च्या वेळी एकदाच तयार होतो. सगळे कॉल तोच वापरतात.",
    w_py_compare_only: "ही ओळ फक्त तुलना करते आणि उत्तर टाकून देते. = हवे होते का?",
    w_py_is_literal: "is विचारते “तेच ऑब्जेक्ट आहे का?”. किमतींची तुलना == ने करा.",
    w_py_method_none: "ही method list बदलते आणि None परत देते, म्हणून नावाला None मिळते.",
    a_no_object: "{word} नावाचे ऑब्जेक्ट नाही.",
    a_not_value: "{word} ही एक साधी किंमत नाही. संख्या, अवतरणातला मजकूर, True, False किंवा None लिहा.",
    a_needs_quotes: "मजकूर अवतरणात लिहा, जसे '{word}'. नावासाठी खालचे बाण वापरा.",
    a_not_name: "{word} हे नाव चालत नाही.",
    a_same_key: "{word} साठी आधीच चौकट आहे."
  }
};
var KEYS = Object.fromEntries(Object.entries(TEXT).map(([l, x]) => [l, Object.keys(x)]));

// core/guide.js
var ABOUT = {
  variable: ["your variable", "तुमचा व्हेरिएबल"],
  pointer: ["your pointer", "तुमचा पॉइंटर"],
  array: ["your array", "तुमचा अ‍ॅरे"],
  function: ["your function", "तुमचे फंक्शन"],
  member: ["member of the struct", "struct मधला भाग"],
  word: ["word of the language", "भाषेतला शब्द"],
  list: ["your list", "तुमची लिस्ट"],
  dict: ["your dictionary", "तुमची डिक्शनरी"],
  attribute: ["name inside the object", "ऑब्जेक्टमधले नाव"],
  print: ["print on the screen", "स्क्रीनवर छापा"],
  read: ["read input", "इनपुट वाचा"],
  loop_all: ["visit every item", "प्रत्येक घटक पाहा"],
  loop_n: ["repeat a fixed number of times", "ठरावीक वेळा पुन्हा करा"],
  loop_while: ["repeat while this is true", "हे खरे असेपर्यंत पुन्हा करा"],
  test: ["do this only if it is true", "खरे असेल तरच करा"],
  test_else: ["one of two ways", "दोनपैकी एक मार्ग"],
  first: ["a small complete program", "एक छोटा पूर्ण प्रोग्राम"],
  include: ["needed for these functions", "या फंक्शनसाठी लागते"],
  make_int: ["a new whole number", "नवीन पूर्णांक"],
  make_array: ["five numbers in a row", "ओळीने पाच संख्या"],
  make_pointer: ["a pointer to {x}", "{x} कडे दाखवणारा पॉइंटर"],
  make_heap: ["ask for memory on the heap", "heap वर मेमरी मागा"],
  check_null: ["malloc can fail, so check", "malloc अपयशी होऊ शकते, म्हणून तपासा"],
  write_through: ["change the box {x} points to", "{x} दाखवतो ती चौकट बदला"],
  move_pointer: ["move the arrow of {x}", "{x} चा बाण हलवा"],
  free: ["give the memory back", "मेमरी परत द्या"],
  clear_pointer: ["so nobody uses freed memory", "म्हणजे free केलेली मेमरी कोणी वापरणार नाही"],
  end_main: ["the program ended well", "प्रोग्राम नीट संपला"],
  give_back: ["give a value back", "किंमत परत द्या"],
  new_function: ["your own function", "तुमचे स्वतःचे फंक्शन"],
  new_struct: ["put several values together", "अनेक किमती एकत्र ठेवा"],
  call: ["call your function", "तुमचे फंक्शन वापरा"],
  add_one: ["add to {x}", "{x} मध्ये मिळवा"],
  make_list: ["a new list", "नवीन लिस्ट"],
  make_dict: ["a new dictionary", "नवीन डिक्शनरी"],
  make_text: ["a new text", "नवीन मजकूर"],
  append: ["add at the end of {x}", "{x} च्या शेवटी जोडा"],
  copy: ["a second list with the same items", "त्याच घटकांची दुसरी लिस्ट"],
  share: ["a second name for the same object", "त्याच ऑब्जेक्टचे दुसरे नाव"],
  set_key: ["add or change one key", "एक key जोडा किंवा बदला"],
  sort: ["sort it; gives None back", "क्रमाने लावते; परत None देते"],
  read_number: ["input is text, so turn it into a number", "इनपुट मजकूर असतो, त्याची संख्या करा"],
  new_class: ["your own kind of object", "तुमच्या प्रकारचे ऑब्जेक्ट"],
  try: ["catch an error", "चूक पकडा"],
  import: ["needed for these functions", "या फंक्शनसाठी लागते"],
  printf: ["print text and values", "मजकूर आणि किमती छापा"],
  scanf: ["read a value; needs &", "किंमत वाचा; & लागतो"],
  malloc: ["ask for memory on the heap", "heap वर मेमरी मागा"],
  calloc: ["the same, filled with 0", "तेच, पण 0 ने भरलेले"],
  realloc: ["change the size of a block", "ब्लॉकचा आकार बदला"],
  strlen: ["length of a text", "मजकुराची लांबी"],
  strcpy: ["copy a text", "मजकूर कॉपी करा"],
  strcmp: ["compare texts; 0 means equal", "मजकूर तुलना; 0 म्हणजे सारखे"],
  strcat: ["join two texts", "दोन मजकूर जोडा"],
  puts: ["print a text and a new line", "मजकूर आणि नवी ओळ छापा"],
  putchar: ["print one letter", "एक अक्षर छापा"],
  getchar: ["read one letter", "एक अक्षर वाचा"],
  fgets: ["read a whole line", "पूर्ण ओळ वाचा"],
  sizeof: ["size in bytes", "बाइटमध्ये आकार"],
  sqrt: ["square root", "वर्गमूळ"],
  pow: ["power", "घात"],
  abs: ["without the minus sign", "उणे चिन्हाशिवाय"],
  rand: ["a random number", "यादृच्छिक संख्या"],
  exit: ["stop the program", "प्रोग्राम थांबवा"],
  len: ["how many items", "किती घटक"],
  range: ["numbers 0, 1, 2, …", "संख्या 0, 1, 2, …"],
  input: ["read one line as text", "एक ओळ मजकूर म्हणून वाचा"],
  int: ["turn into a whole number", "पूर्णांकात बदला"],
  float: ["turn into a decimal number", "दशांश संख्येत बदला"],
  str: ["turn into text", "मजकुरात बदला"],
  sum: ["add all items", "सर्वांची बेरीज"],
  min: ["the smallest", "सर्वात लहान"],
  max: ["the largest", "सर्वात मोठे"],
  sorted: ["a new list in order", "क्रमाने नवीन लिस्ट"],
  enumerate: ["number and item together", "क्रमांक आणि घटक एकत्र"],
  type: ["which kind of value", "कोणत्या प्रकारची किंमत"],
  id: ["which object it is", "कोणते ऑब्जेक्ट आहे"],
  insert: ["add at a place", "ठरावीक जागी जोडा"],
  pop: ["take an item out", "एक घटक काढून घ्या"],
  remove: ["remove this value", "ही किंमत काढा"],
  reverse: ["turn the order around", "क्रम उलटा करा"],
  index: ["where the value is", "किंमत कुठे आहे"],
  count: ["how many times", "किती वेळा"],
  extend: ["add all items of another list", "दुसऱ्या लिस्टचे सर्व घटक जोडा"],
  clear: ["remove everything", "सर्व काढा"],
  get: ["value of a key, or None", "key ची किंमत, नाहीतर None"],
  keys: ["all keys", "सर्व key"],
  values: ["all values", "सर्व किमती"],
  items: ["keys with their values", "key आणि किंमत एकत्र"],
  update: ["add from another one", "दुसऱ्यातून जोडा"],
  add: ["add one value", "एक किंमत जोडा"],
  upper: ["to capital letters", "मोठी अक्षरे करा"],
  lower: ["to small letters", "लहान अक्षरे करा"],
  split: ["cut into a list of words", "शब्दांची लिस्ट करा"],
  strip: ["remove spaces at both ends", "दोन्ही टोकांच्या मोकळ्या जागा काढा"],
  replace: ["put another text in place", "त्या जागी दुसरा मजकूर ठेवा"],
  join: ["join a list into one text", "लिस्टचा एक मजकूर करा"],
  find: ["where it is, or -1", "कुठे आहे, नाहीतर -1"],
  randint: ["a random whole number", "यादृच्छिक पूर्णांक"],
  choice: ["one random item", "एक यादृच्छिक घटक"],
  deepcopy: ["copies the lists inside too", "आतल्या लिस्टही कॉपी करते"]
};
var say = (key, x = "") => (ABOUT[key]?.[getLanguage() === "mr" ? 1 : 0] ?? "").replaceAll("{x}", x);
var C_CALLS = { printf: 'printf("$0");', scanf: 'scanf("%d", &$0);', malloc: "malloc(sizeof(int)$0)", calloc: "calloc($0, sizeof(int))", realloc: "realloc($0)", free: "free($0);", strlen: "strlen($0)", strcpy: "strcpy($0)", strcmp: "strcmp($0)", strcat: "strcat($0)", puts: 'puts("$0");', putchar: "putchar($0);", getchar: "getchar()", fgets: "fgets($0)", sizeof: "sizeof($0)", sqrt: "sqrt($0)", pow: "pow($0)", abs: "abs($0)", rand: "rand()", exit: "exit($0);" };
var C_WORDS = ["int", "char", "float", "double", "void", "struct", "return", "if", "else", "while", "for", "do", "switch", "case", "break", "continue", "const", "long", "unsigned", "NULL"];
var PY_CALLS = { print: 1, len: 1, range: 1, input: 1, int: 1, float: 1, str: 1, sum: 1, min: 1, max: 1, sorted: 1, enumerate: 1, abs: 1, type: 1, id: 1 };
var PY_WORDS = ["True", "False", "None", "and", "or", "not", "in", "is", "if", "elif", "else", "for", "while", "def", "return", "class", "break", "continue", "pass", "import", "from", "try", "except", "global", "del", "lambda"];
var PY_METHODS = {
  list: ["append", "insert", "pop", "remove", "sort", "reverse", "copy", "index", "count", "extend", "clear"],
  dict: ["get", "keys", "values", "items", "pop", "update", "copy", "clear"],
  set: ["add", "remove", "update", "copy", "clear"],
  str: ["upper", "lower", "split", "strip", "replace", "join", "find", "count", "index"],
  math: ["sqrt", "pow"],
  random: ["randint", "choice"],
  copy: ["copy", "deepcopy"],
  number: []
};
var NO_VALUES = /* @__PURE__ */ new Set(["sort", "reverse", "copy", "clear", "keys", "values", "items", "upper", "lower", "split", "strip", "pop"]);
function quiet(before, python) {
  let inside = "";
  for (let i = 0; i < before.length; i++) {
    const c = before[i], three = before.slice(i, i + 3);
    if (!inside) {
      if (python ? c === "#" : before.startsWith("//", i)) inside = "\n";
      else if (!python && before.startsWith("/*", i)) {
        inside = "*/";
        i++;
      } else if (python && (three === '"""' || three === "'''")) {
        inside = three;
        i += 2;
      } else if (c === '"' || c === "'") inside = c;
    } else if (c === "\\" && inside !== "\n" && inside !== "*/") i++;
    else if (before.startsWith(inside, i)) {
      i += inside.length - 1;
      inside = "";
    } else if (c === "\n" && inside.length === 1) inside = "";
  }
  return !!inside;
}
function commas(s) {
  const out = [""];
  let deep = 0;
  for (const m of s.matchAll(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|./g)) {
    const c = m[0];
    if ("([{".includes(c)) deep++;
    if (")]}".includes(c)) deep--;
    if (c === "," && !deep) out.push("");
    else out[out.length - 1] += c;
  }
  return out;
}
var FORMAT = { int: "%d", char: "%c", float: "%.2f", double: "%.2f", long: "%ld", short: "%d", unsigned: "%u", bool: "%d" };
function readC(before) {
  const short = /* @__PURE__ */ new Map();
  before = before.replace(/typedef\s+struct\s*(\w*)\s*\{([^}]*)\}\s*(\w+)\s*;/g, (_, tag, inside, name) => {
    short.set(name, tag || name);
    return `struct ${tag || name} {${inside}};`;
  });
  for (const [name, tag] of short) before = before.replace(new RegExp(`(struct\\s+)?\\b${name}\\b`, "g"), (m, s1) => s1 ? m : `struct ${tag}`);
  before = before.replace(/^([ \t]*(?:int|char|float|double|long)[ \t]+[*\w \t,=&.'"+\-[\]]*[\w\]'"])[ \t]*(?=\n)/gm, "$1;");
  const structs = {}, functions = [], scopes = [[]];
  for (const m of before.matchAll(/struct\s+(\w+)\s*\{([^}]*)\}/g)) structs[m[1]] = m[2].split(";").flatMap((d) => variables(d));
  let returns = null, main = false, current = null;
  const text = before.replace(/"(?:\\.|[^"\\\n])*"/g, '""').replace(/struct\s+\w+\s*\{[^}]*\}\s*;/g, "").replace(/\/\/.*|\/\*[\s\S]*?\*\/|^\s*#.*$/gm, "").replace(/=\s*\{[^}]*\}/g, (m) => m.replace(/[{}]/g, (x) => x === "{" ? "[" : "]")).replace(/\bfor\s*\((?:[^()]|\([^()]*\))*\)/g, (m) => m.replace(/;/g, ""));
  for (const m of text.matchAll(/([^;{}]*)([;{}])/g)) {
    const [, part, end] = m, piece = part.trim();
    if (end === "}") {
      if (scopes.length > 1) scopes.pop();
      continue;
    }
    const head = /^((?:struct\s+)?\w+[\s*]+)(\w+)\s*\(([^()]*)\)$/.exec(piece);
    if (end === "{" && head && scopes.length === 1) {
      const inputs = head[3].trim() === "void" ? [] : commas(head[3]).flatMap((d) => variables(d)).map((v) => ({ ...v, input: true }));
      functions.push({ name: head[2], inputs, type: head[1].trim() });
      returns = head[1].trim();
      main = head[2] === "main";
      scopes.push([...inputs]);
      current = head[2];
      continue;
    }
    if (end === "{") {
      scopes.push(counter(piece));
      continue;
    }
    scopes.at(-1).push(...variables(piece));
  }
  const loops = counter(/[^{}]*$/.exec(text)[0].split(";").slice(/\bfor\s*\([^)]*$/.test(text) ? 0 : -1).join(";"));
  const all = /* @__PURE__ */ new Map();
  for (const v of [...scopes.flat(), ...loops]) all.set(v.name, v);
  return { structs, functions, names: [...all.values()].reverse(), top: scopes.length === 1, returns, main, current, node: short.has("Node") ? "Node" : "struct Node" };
}
var counter = (s) => {
  const all = [...s.matchAll(/\bfor\s*\(\s*int\s+(\w+)/g)];
  return all.map((m) => ({ name: m[1], base: "int", stars: 0, size: null, value: "0" }));
};
function variables(piece) {
  const m = /^\s*(?:const\s+|static\s+)*((?:unsigned\s+|signed\s+|long\s+)*(?:int|char|float|double|long|short|unsigned|bool)|struct\s+\w+)\b([\s\S]+)$/.exec(piece);
  if (!m || /^\s*\*?\s*\w+\s*\(/.test(m[2])) return [];
  const fixed = /^\s*(static\s+)?const\b/.test(piece);
  return commas(m[2]).flatMap((d) => {
    const n = /^\s*(\**)\s*(\w+)\s*(?:\[\s*(\w*)\s*\])?\s*(?:=\s*([\s\S]*))?$/.exec(d);
    return n ? [{ name: n[2], base: m[1].replace(/\s+/g, " ").trim(), stars: n[1].length, size: n[3] === void 0 ? null : n[3] || String(commas((n[4] || "").replace(/^\s*[[{]|[\]}]\s*$/g, "")).filter((x) => x.trim()).length || ""), value: n[4]?.trim(), fixed }] : [];
  });
}
function linesC(info, before, source) {
  const out = [], add = (code, about, x2) => out.push({ code, note: say(about, x2) }), { names } = info, has = (h) => source.includes(`<${h}>`);
  const body = (head, inner = "$0") => `${head} {
    ${inner}
}`;
  if (!source.trim()) add('#include <stdio.h>\n\nint main(void)\n{\n    int a = 5;\n    $0printf("%d\\n", a);\n    return 0;\n}\n', "first");
  if (info.top) {
    if (!has("stdio.h")) add("#include <stdio.h>", "include");
    if (!has("stdlib.h")) add("#include <stdlib.h>", "include");
    if (!has("string.h")) add("#include <string.h>", "include");
    if (!/\bmain\s*\(/.test(source)) add("int main(void)\n{\n    $0\n    return 0;\n}", "new_function");
    if (!/\bswap\b/.test(source)) add("void swap(int *a, int *b)\n{\n    int t = *a;\n    *a = *b;\n    *b = t;$0\n}", "new_function");
    if (!/\badd\b/.test(source)) add("int add(int a, int b)\n{\n    return a + b;$0\n}", "new_function");
    if (!/\bNode\b/.test(source)) add("struct Node {\n    int data;\n    struct Node *next;$0\n};", "new_struct");
    return out;
  }
  const fresh = (...wanted) => wanted.find((w) => !new RegExp(`\\b${w}\\b`).test(source)) || "value", last = before.trimEnd().split("\n").at(-1) || "";
  const freed = (n) => new RegExp(`free\\(\\s*${n}\\s*\\)`).test(before), heap = (n) => new RegExp(`\\b${n}\\s*=\\s*(\\([^)]*\\)\\s*)?(malloc|calloc|realloc)\\b`).test(before);
  const just = /^\s*free\((\w+)\);/.exec(last);
  if (just) add(`${just[1]} = NULL;`, "clear_pointer");
  const numbers = names.filter((n) => !n.stars && n.size === null && FORMAT[n.base]), pointers = names.filter((n) => n.stars === 1 && n.size === null), arrays = names.filter((n) => n.size !== null && !n.stars), i = fresh("i", "j", "k");
  for (const p of pointers) if (heap(p.name) && last.includes("alloc") && last.includes(p.name)) add(`if (${p.name} == NULL) return 1;`, "check_null");
  for (const a of arrays.slice(0, 2)) {
    if (a.base === "char") {
      if (a.value) add(`printf("%s\\n", ${a.name});`, "print");
    } else if (a.size && FORMAT[a.base]) add(body(`for (int ${i} = 0; ${i} < ${a.size}; ${i}++)`, `printf("${FORMAT[a.base]} ", ${a.name}[${i}]);$0`), "loop_all");
  }
  for (const p of pointers.slice(0, 3)) {
    if (freed(p.name)) continue;
    const same = numbers.find((n) => n.base === p.base && (p.fixed || !n.fixed));
    if (p.value === void 0 && same && !heap(p.name) && !p.input) add(`${p.name} = &${same.name};`, "move_pointer", p.name);
    else if (FORMAT[p.base] && p.base !== "char") {
      if (!p.fixed) add(`*${p.name} = 10;`, "write_through", p.name);
      add(`printf("${FORMAT[p.base]}\\n", *${p.name});`, "print");
    }
    if (heap(p.name)) add(`free(${p.name});`, "free");
  }
  for (const n of numbers.slice(0, 3)) {
    const shown = before.includes(`%`) && new RegExp(`printf\\([^;]*\\b${n.name}\\b`).test(before);
    if (!shown) add(`printf("${FORMAT[n.base]}\\n", ${n.name});`, "print");
    if (n.value === void 0 && !n.input && n.base === "int" && !new RegExp(`&${n.name}\\b`).test(before)) add(`scanf("%d", &${n.name});`, "read");
  }
  const x = numbers.find((n) => n.base === "int");
  for (const f of info.functions) if (f.name !== "main" && f.name !== info.current && !before.slice(before.lastIndexOf("\n}")).includes(`${f.name}(`)) {
    const used = /* @__PURE__ */ new Map(), values = f.inputs.map((v) => {
      const fits = names.filter((n2) => n2.base === v.base && (n2.stars === v.stars || n2.stars === 0 && v.stars === 1 && (v.fixed || !n2.fixed))), k = `${v.base}${v.stars}`, at = used.get(k) || 0;
      used.set(k, at + 1);
      const n = fits[fits.length - 1 - at] || fits[0];
      return !n ? null : n.stars < v.stars && n.size === null ? `&${n.name}` : n.size !== null && !v.stars && v.size === null ? null : n.name;
    });
    if (!values.includes(null)) add(`${f.name}(${values.join(", ")});`, "call");
  }
  if (x) {
    add(`${x.fixed ? "const " : ""}int *${fresh("p", "q", "r")} = &${x.name};`, "make_pointer", x.name);
    add(body(`if (${x.name} > 0)`), "test");
    add(`if (${x.name} > 0) {
    $0
} else {
    
}`, "test_else");
    if (!x.fixed) add(body(`while (${x.name} > 0)`, `${x.name}--;$0`), "loop_while");
  }
  add(body(`for (int ${i} = 0; ${i} < 5; ${i}++)`), "loop_n");
  add(`int ${fresh("a", "b", "c", "n")} = 5;`, "make_int");
  add(`int ${fresh("marks", "numbers", "data")}[5] = {1, 2, 3, 4, 5};`, "make_array");
  if (has("stdlib.h")) {
    add(`int *${fresh("p", "q", "r")} = malloc(sizeof(int));`, "make_heap");
    if (info.structs.Node) add(`${info.node} *${fresh("head", "node", "next")} = malloc(sizeof(${info.node}));`, "make_heap");
  }
  add('printf("Hello\\n");', "print");
  if (info.main) add("return 0;", "end_main");
  else if (info.returns !== "void" && x && info.returns === "int") add(`return ${x.name};`, "give_back");
  return out;
}
function readPython(before, source) {
  const kinds = /* @__PURE__ */ new Map(), newest = (n, k) => {
    kinds.delete(n);
    kinds.set(n, k);
  }, functions = [], classes = {};
  for (const m of source.matchAll(/^( *)def\s+(\w+)\s*\(([^)]*)\)/gm)) if (!m[1]) functions.push({ name: m[2], inputs: commas(m[3]).map((x) => x.split(/[=:]/)[0].trim()).filter(Boolean), least: commas(m[3]).filter((x) => x.trim() && !x.includes("=")).length });
  for (const m of source.matchAll(/^class\s+(\w+)[^\n]*\n((?:[ \t]+.*\n?|\n)*)/gm)) classes[m[1]] = { inputs: commas(/def\s+__init__\s*\(([^)]*)\)/.exec(m[2])?.[1] || "").slice(1).map((x) => x.trim()).filter(Boolean), names: [...new Set([...m[2].matchAll(/self\.(\w+)\s*=/g)].map((x) => x[1]))], methods: [...m[2].matchAll(/def\s+((?!__)\w+)/g)].map((x) => x[1]) };
  const kind = (v) => {
    const t = v.trim(), other = /^(\w+)(?:\.copy\(\))?$/.exec(t), made = /^(\w+)\(/.exec(t);
    return /^\[|^(list|sorted)\(|\.split\(/.test(t) ? "list" : /^\{\s*\}|^\{[^{}]*?:|^dict\(/.test(t) ? "dict" : /^\{|^set\(/.test(t) ? "set" : /^[fFrR]?["']|^(str|input)\(/.test(t) ? "str" : /^-?\d|^(int|float|len|sum)\(/.test(t) ? "number" : classes[made?.[1]] ? made[1] : kinds.get(other?.[1]) || "";
  };
  const now = /^ */.exec(before.slice(before.lastIndexOf("\n") + 1))[0].length, lines = before.split("\n");
  let inside = null;
  for (let i = lines.length - 2, most = now; i >= 0 && most > 0; i--) {
    const n = /^ */.exec(lines[i])[0].length;
    if (!lines[i].trim() || n >= most) continue;
    if (/^\s*def\s/.test(lines[i])) {
      inside = i;
      break;
    }
    most = n;
  }
  lines.forEach((l, i) => {
    const def = /^( *)def\s+\w+\s*\(([^)]*)\)/.exec(l);
    if (def) {
      if (i === inside) for (const x of commas(def[2])) {
        const [n, v] = x.split("=");
        if (n.trim()) kinds.set(n.trim(), v ? kind(v) : "");
      }
      return;
    }
    if (/^ /.test(l) && inside !== null && i < inside) return;
    if (/^ /.test(l) && inside === null) {
      let k = i;
      while (k >= 0 && (/^ /.test(lines[k]) || !lines[k].trim())) k--;
      if (/^(def|class)\b/.test(lines[k] || "")) return;
    }
    const m = /^\s*(\w+)\s*=(?!=)\s*(.+)$/.exec(l), loop = /^\s*for\s+(\w+(?:\s*,\s*\w+)*)\s+in\s+(.*?):/.exec(l);
    if (m) newest(m[1], kind(m[2]));
    if (loop) for (const n of loop[1].split(",")) newest(n.trim(), /^range/.test(loop[2]) ? "number" : "");
    const mod = /^\s*import\s+(\w+)/.exec(l);
    if (mod) kinds.set(mod[1], `module ${mod[1]}`);
  });
  return { names: [...kinds].filter(([n]) => n !== "self").map(([name, k]) => ({ name, kind: k })).reverse(), self: kinds.has("self"), functions, classes, inside: inside !== null, modules: new Set([...source.matchAll(/^\s*import\s+(\w+)/gm)].map((m) => m[1])), current: inside === null ? null : /def\s+(\w+)/.exec(lines[inside])[1] };
}
function linesPython(info, before, source) {
  const out = [], add = (code, about, x) => out.push({ code, note: say(about, x) }), { names } = info, free = (...w) => w.find((x) => !new RegExp(`\\b${x}\\b`).test(source)) || "value";
  const of = (k) => names.filter((n) => n.kind === k), printed = (n) => new RegExp(`print\\([^\\n]*\\b${n}\\b`).test(before);
  if (!source.trim()) add("a = [1, 2, 3]\nb = a\nb.append(4)\nprint(a)$0\n", "first");
  if (names[0] && !names[0].kind.startsWith("module") && !printed(names[0].name)) add(`print(${names[0].name})`, "print");
  for (const l of of("list").slice(0, 2)) {
    add(`for ${free("item", "x", "one")} in ${l.name}:
    $0`, "loop_all");
    add(`${l.name}.append($0)`, "append", l.name);
    if (!printed(l.name)) add(`print(${l.name})`, "print");
    add(`${free("b", "other", "saved")} = ${l.name}`, "share");
    add(`${free("b", "other", "saved")} = ${l.name}.copy()`, "copy");
    add(`${l.name}.sort()`, "sort");
  }
  for (const d of of("dict").slice(0, 2)) {
    add(`for key, value in ${d.name}.items():
    $0`, "loop_all");
    add(`${d.name}["$0"] = 1`, "set_key");
    if (!printed(d.name)) add(`print(${d.name})`, "print");
  }
  for (const n of of("number").slice(0, 2)) {
    if (!printed(n.name)) add(`print(${n.name})`, "print");
    add(`if ${n.name} > 0:
    $0`, "test");
    add(`if ${n.name} > 0:
    $0
else:
    `, "test_else");
    add(`${n.name} += 1`, "add_one", n.name);
    add(`while ${n.name} > 0:
    ${n.name} -= 1$0`, "loop_while");
  }
  for (const n of names.filter((x) => x.kind === "str" || x.kind === "").slice(0, 2)) if (!printed(n.name)) add(`print(${n.name})`, "print");
  const around = before.slice(Math.max(before.lastIndexOf("\ndef "), 0));
  for (const f of info.functions) if (f.name !== info.current && !around.includes(`${f.name}(`, around.startsWith("\ndef ") ? around.indexOf(":") : 0) && f.least <= names.length) add(`${f.name}(${f.inputs.slice(0, f.least).map((x, i) => (names.find((n) => n.name === x) || names[names.length - 1 - i] || { name: x }).name).join(", ")})`, "call");
  add(`for ${free("i", "j", "k")} in range(5):
    $0`, "loop_n");
  add(`${free("a", "marks", "data")} = [1, 2, 3]`, "make_list");
  add(`${free("stock", "ages", "table")} = {"pen": 4, "cap": 9}`, "make_dict");
  add(`${free("x", "n", "total")} = 5`, "make_int");
  add(`${free("name", "text")} = input("Name: ")`, "read");
  add(`${free("n", "number")} = int(input("Number: "))`, "read_number");
  add('print("Hello")', "print");
  if (info.inside) {
    const x = names.find((n) => n.kind !== "");
    add(`return ${x ? x.name : names[0]?.name ?? "None"}`, "give_back");
  } else {
    if (!/\badd\b/.test(source)) add("def add(a, b):\n    return a + b$0", "new_function");
    if (!/class\s+Node\b/.test(source)) add("class Node:\n    def __init__(self, data):\n        self.data = data\n        self.next = None$0", "new_class");
  }
  add('try:\n    $0\nexcept ValueError:\n    print("Not a number")', "try");
  if (!info.inside) {
    for (const m of ["math", "random", "copy"]) if (!info.modules.has(m)) add(`import ${m}`, "import");
  }
  return out;
}
function guide(source, at, language2 = "c") {
  const python = language2 === "python", before = source.slice(0, at), start = before.lastIndexOf("\n") + 1, left = before.slice(start), rest = source.slice(at).split("\n")[0];
  if (/^\w/.test(rest) || quiet(before, python)) return null;
  const word = /\w*$/.exec(left)[0], typed = left.trimStart(), above = before.slice(0, start), items = [], low = word.toLowerCase();
  if (/^\d/.test(word)) return null;
  const add = (show, code, note, kind) => {
    if (!items.some((i) => i.show === show)) items.push({ show, code, note, kind });
  };
  const done = (from) => {
    const t = source.slice(from, at);
    const list = items.filter((i) => i.code.replace("$0", "") !== t);
    return list.length ? { from, typed: t, items: list.slice(0, 40) } : null;
  };
  const starts = (n) => n.toLowerCase().startsWith(low), info = python ? readPython(before, source) : readC(before), alone = !rest.trim();
  const call = (n, about = n, x = "") => add(`${n}()`, NO_VALUES.has(n) ? `${n}()$0` : `${n}($0)`, say(about, x), "function");
  const inside = /(\w+)(?:\[[^\]]*\])?\s*(\.|->)\s*\w*$/.exec(left);
  if (inside) {
    if (!python) {
      const v = info.names.find((n) => n.name === inside[1]);
      for (const m of info.structs[v?.base.replace("struct ", "")] || []) if (starts(m.name)) add(m.name, m.name, say("member"), "name");
    } else {
      const k = inside[1] === "self" ? Object.keys(info.classes).at(-1) : info.names.find((n) => n.name === inside[1])?.kind || "", c = info.classes[k];
      if (c) {
        c.names.filter(starts).forEach((n) => add(n, n, say("attribute"), "name"));
        c.methods.filter(starts).forEach((n) => call(n, "function"));
      } else for (const n of PY_METHODS[k.replace("module ", "")] || (k ? [] : [.../* @__PURE__ */ new Set([...PY_METHODS.list, ...PY_METHODS.dict, ...PY_METHODS.str])])) if (starts(n)) call(n, n, inside[1]);
    }
    return done(at - word.length);
  }
  if (python ? /^\s*(def|class|from)\s|^\s*for\s+[\w, ]*$/.test(left) && !/^\s*for\s+\w+\s+$/.test(left) : /\b(int|char|float|double|long|struct)\s*[\s*]+\w*$/.test(left) && !/^\s*int\s+m?a?i?n?$/.test(left)) return null;
  if (python && /^\s*import\s/.test(left)) {
    for (const m of ["math", "random", "copy"]) if (starts(m)) add(m, m, say("import"), "word");
    return done(at - word.length);
  }
  const begin = typed.toLowerCase().replace(/\s+/g, " ");
  if (alone) for (const l of python ? linesPython(info, above + left.slice(0, left.length - typed.length), source) : linesC(info, above, source)) {
    const first = l.code.replace("$0", "").split("\n")[0];
    if (first.toLowerCase().startsWith(begin)) add(l.code.replace("$0", "").split("\n").length > 1 ? `${first} …` : first, l.code, l.note, "line");
  }
  if (!typed) {
    items.splice(12);
    return done(at);
  }
  const lineItems = items.splice(0), startOfLine = word === typed;
  if (word) {
    for (const n of info.names) if (starts(n.name)) add(n.name, n.name, python ? say(n.kind === "list" ? "list" : n.kind === "dict" ? "dict" : "variable") : `${n.base}${n.stars ? ` ${"*".repeat(n.stars)}` : ""}${n.size !== null ? ` [${n.size}]` : ""}, ${say(n.size !== null ? "array" : n.stars ? "pointer" : "variable")}`, "name");
    for (const f of info.functions) if (f.name !== "main" && starts(f.name)) add(`${f.name}(${f.inputs.map((x) => x.name || x).join(", ")})`, `${f.name}($0)`, say("function"), "function");
    if (python) {
      for (const c of Object.keys(info.classes)) if (starts(c)) add(`${c}(${info.classes[c].inputs.join(", ")})`, `${c}($0)`, say("new_class"), "function");
      for (const n of Object.keys(PY_CALLS)) if (starts(n)) call(n);
      for (const w of PY_WORDS) if (starts(w)) add(w, w, say("word"), "word");
    } else {
      if (!info.top) {
        for (const [n, code] of Object.entries(C_CALLS)) if (starts(n)) {
          const end = startOfLine && alone;
          add(`${n}()`, end ? code : code.replace(/;$/, ""), say(n), "function");
        }
      }
      for (const w of C_WORDS) if (starts(w)) add(w, w, say("word"), "word");
    }
  }
  const wholeFrom = at - typed.length, words = items.map((i) => ({ ...i, code: startOfLine ? i.code : typed.slice(0, typed.length - word.length) + i.code }));
  const exact = (w) => w.show.replace(/\(.*/, "").toLowerCase() === low;
  items.length = 0;
  for (const i of [...words.filter((w) => w.kind !== "word" && !(w.kind === "function" && lineItems.length && startOfLine && !exact(w))), ...lineItems, ...words]) if (!items.some((x) => x.show === i.show)) items.push(i);
  return word || lineItems.length ? done(wholeFrom) : null;
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  guide,
  setLanguage
});
