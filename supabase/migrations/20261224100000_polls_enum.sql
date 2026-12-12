-- Nouveau type de message « sondage » (fichier séparé : une valeur d'enum
-- ajoutée n'est utilisable qu'après la validation de sa transaction).
alter type public.message_kind add value if not exists 'poll';
