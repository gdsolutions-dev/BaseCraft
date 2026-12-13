// The texts every tutorial home form shares (T01 spells them out itself); `sub` is the subtitle under the title.
export function commonTexts(t, title, sub) {
  return { lessons: t('LESSONS', 'LEÇONS'), lesson: t('LESSON', 'LEÇON'), explanation: t('WHAT TO KNOW', 'À SAVOIR'), exercise: t('YOUR TURN', 'À VOUS DE JOUER'), object: t('Example to open', 'Exemple à ouvrir'),
    done: t('Done', 'Fait'), openExample: t('Open example', 'Ouvrir l\'exemple'), showSolution: t('Show solution', 'Voir la solution'), close: t('Close', 'Fermer'),
    hint: t('Pick a lesson, open its example, try the exercise, then tick Done.', 'Choisissez une leçon, ouvrez l\'exemple, faites l\'exercice, puis cochez Fait.'),
    content: t('An error, or a button that does nothing? Click Enable Content in the security bar.', 'Une erreur ou un bouton muet ? Cliquez sur Activer le contenu dans la barre de sécurité.'),
    progressFmt: t('Lessons done: {done} of {total}', 'Leçons terminées : {done} sur {total}'), progressDesc: t('Progress shown on the home form.', 'Progression affichée sur le formulaire d\'accueil.'),
    desc: t('The lessons of this tutorial and their progress.', 'Les leçons de ce tutoriel et leur progression.'), homeTitle: title, homeSub: sub };
}
/** Names of the Lessons table and its objects, shared by the tutorials. */
export const lessonNames = (t) => ({ table: t('Lessons', 'Leçons'), no: t('LessonNo', 'NoLeçon'), title: t('Title', 'Titre'), explanation: t('Explanation', 'Explication'), example: t('Example', 'Exemple'), exercise: t('Exercise', 'Exercice'),
  solution: 'Solution', done: t('Done', 'Fait'), form: t('frmHome', 'frmAccueil'), list: 'lstLessons', query: t('qryLessonList', 'qryListeLeçons'), module: t('Progress', 'Progression'),
  macroExample: t('mcrOpenExample', 'mcrOuvrirExemple'), macroSolution: t('mcrShowSolution', 'mcrMontrerSolution') });
