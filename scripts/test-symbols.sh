#!/bin/bash
# content/symbols.md の「使用例」が、書いてある通りに動くかを bash で確かめる。
# 使い方: bash scripts/test-symbols.sh
# 作業用ディレクトリは mktemp で作り、終わったら消す。

pass=0
fail=0
# check "名前" "期待値" "実際の値"
check() {
  if [[ "$2" == "$3" ]]; then
    pass=$((pass + 1))
  else
    fail=$((fail + 1))
    printf 'NG: %s\n   期待: [%s]\n   実際: [%s]\n' "$1" "$2" "$3"
  fi
}

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work" || exit 1

# --- スクリプトの基本 ---
printf '#!/bin/bash\necho shebang-ok\n' > s.sh
chmod +x s.sh
check '#!' 'shebang-ok' "$(./s.sh)"

x=1 # コメント
check '#' '1' "$x"

check '\ (エスケープ)' '"Hi"' "$(echo \"Hi\")"
check '\ (行継続)' 'ab' "$(echo a\
b)"

check '; (順番に実行)' $'1\n2' "$(echo 1; echo 2)"

case x in x) r=match ;; esac
check ';; (case)' 'match' "$r"

: > file.txt
check ': (ヌルコマンド・成功)' '0' "$(:; echo $?)"
echo data > file.txt; : > file.txt
check ': > file.txt (空にする)' '0' "$(wc -c < file.txt)"

echo 'echo sourced-ok' > lib.sh
check '. (source)' 'sourced-ok' "$(. ./lib.sh)"
. ./lib.sh > /dev/null; check '. (現在のシェルで実行)' '0' "$?"
echo 'LIBVAR=set' > lib2.sh; . ./lib2.sh
check '. (変数が残る)' 'set' "$LIBVAR"
r2=''; out=''
case a in a) out+=A ;& b) out+=B ;; c) out+=C ;; esac
check ';& (次の処理も実行)' 'AB' "$out"

check '~ (チルダ展開)' "$HOME/bin" "$(echo ~/bin)"

# --- 変数・展開 ---
var=hello
check '$var' 'hello' "$var"
set -- p1 p2
check '$1' 'p1' "$1"
unset u
check '${var:-default}' 'default' "${u:-default}"
check '${#var}' '5' "${#var}"

check '$# (引数の数)' '2' "$#"
check '$$ (PID)' "$BASHPID" "$$"
sleep 0.2 & bgpid=$!
check '$! (直近のバックグラウンドの PID)' "$bgpid" "$!"
wait "$bgpid"
printf 'echo $0\n' > z0.sh
check '$0 (スクリプト名)' './z0.sh' "$(bash ./z0.sh | sed 's/^/.\//;s/^.\/\.\//.\//')"
f=/dir/file.tar.gz
check '${var%pattern}' '/dir/file.tar' "${f%.*}"
check '${var%%pattern}' '/dir/file' "${f%%.*}"
check '${var#pattern}' 'dir/file.tar.gz' "${f#/}"
check '${var##pattern}' 'file.tar.gz' "${f##*/}"

args=()
for arg in "$@"; do args+=("[$arg]"); done
check '"$@" (個別)' '[p1] [p2]' "${args[*]}"
args=(); for arg in "$*"; do args+=("[$arg]"); done
check '"$*" (1つ)' '[p1 p2]' "${args[*]}"

false; check '$? (失敗)' '1' "$?"
true;  check '$? (成功)' '0' "$?"

check '{A,B}.txt (ブレース展開)' 'A.txt B.txt' "$(echo {A,B}.txt)"

touch a.txt b.txt file1.txt c.log
check '* (ワイルドカード)' 'a.txt b.txt file.txt file1.txt' "$(echo *.txt)"
check '? (ワイルドカード)' 'file1.txt' "$(echo file?.txt)"
check '[a-z]* (文字クラス)' 'a.txt b.txt c.log file.txt file1.txt lib.sh lib2.sh s.sh z0.sh' "$(echo [a-z]*)"

# --- クォート ---
check "' ' (そのまま)" '$(date)' "$(echo '$(date)')"
q="$(echo "$(date +%Y)")"
check '" " (展開される)' "$(date +%Y)" "$q"

# --- グループ化・置換・計算 ---
check '( ) (サブシェルで cd)' "$work" "$( (cd /tmp; true); pwd)"
check '( ) (サブシェルの cd は親に影響しない)' "$work" "$(cd /tmp; true; cd "$work"; pwd)"
{ echo g1; echo g2; } > grp.txt
check '{ } (グループ化)' '2' "$(wc -l < grp.txt)"
d1=$(date +%Y); d2=`date +%Y`
check '`cmd`' "$d1" "$d2"
check '$(cmd) (入れ子)' "$(date +%Y)" "$(echo $(date +%Y))"
i=0; (( i++ ))
check '(( i++ ))' '1' "$i"
(( 2 > 1 )); check '(( a > b )) (真)' '0' "$?"
(( 1 > 2 )); check '(( a > b )) (偽)' '1' "$?"
check '$(( 1 + 2 ))' '3' "$(echo $(( 1 + 2 )))"

mkdir A B; touch A/x B/x B/y
check '<(cmd) (diff)' 'y' "$(diff <(ls A) <(ls B) | sed -n 's/^> //p')"
printf 'ERR1\nok\n' | tee >(grep "ERR" > f) > /dev/null
sleep 0.2
check '>(cmd) (tee)' 'ERR1' "$(cat f)"

# --- パイプ・論理演算・実行方法 ---
touch t.sh u.txt
check '|' 't.sh' "$(ls | grep '^t\.sh$')"
check '|& (stderr も渡る)' 'No such file' "$(LC_ALL=C ls /nodir-xyz |& grep -o -i 'no such file')"
check '|| (失敗時だけ)' 'second' "$(false || echo second)"
check '|| (成功なら実行しない)' 'first' "$(echo first || echo second)"
check '&& (成功時だけ)' 'second' "$(true && echo second)"
check '&& (失敗なら実行しない)' '' "$(false && echo second)"
if ! grep -q "ZZZ" file.txt; then r=negated; fi
check '! (否定)' 'negated' "$r"
sleep 0.3 &
pid=$!
kill -0 "$pid" 2>/dev/null; check '& (バックグラウンド)' '0' "$?"
wait "$pid"

# --- オプション ---
check '-l (短いオプション)' '1' "$(ls -l a.txt | wc -l)"
check '- (cat の標準入力)' 'in' "$(echo in | cat -)"
cd /tmp; cd "$work"
check 'cd - (直前のディレクトリ)' '/tmp' "$(cd - 2>&1 | tail -1)"
cd "$work"
touch ./-file
rm -- -file; check '-- (rm -- -file)' 'no' "$([[ -e ./-file ]] && echo yes || echo no)"
check '--help (長いオプション)' '0' "$(ls --help > /dev/null; echo $?)"

# --- リダイレクト ---
ls > list.txt;  check '>' 'yes' "$([[ -s list.txt ]] && echo yes || echo no)"
echo L1 > l.txt; echo L2 >> l.txt
check '>>' '2' "$(wc -l < l.txt)"
ls /nodir-xyz 2> error.log
check '2>' 'yes' "$([[ -s error.log ]] && echo yes || echo no)"
{ echo out; ls /nodir-xyz; } > out.log 2>&1
check '2>&1' '2' "$(wc -l < out.log)"
{ echo out; ls /nodir-xyz; } &> all.log
check '&>' '2' "$(wc -l < all.log)"
check '<' 'L1' "$(head -1 < l.txt)"
check '<< (ヒアドキュメント)' 'x1' "$(cat << EOF
x1
EOF
)"
check '<<- (タブを無視)' 'x2' "$(cat <<- EOF
	x2
	EOF
)"
check '<<< (ヒアストリング)' 'apple' "$(grep "a" <<< "apple")"

# --- 代入・条件判定 ---
v=1; check '= (代入)' '1' "$v"
a=x; b=x
[ "$a" = "$b" ]; check '[ = ]' '0' "$?"
b=y
[ "$a" != "$b" ]; check '[ != ]' '0' "$?"
a=abc
[[ $a == a* ]]; check '[[ == パターン ]]' '0' "$?"
[[ "$a" == "a*" ]]; check '[[ "$a" == "a*" ]] (パターンにならない)' '1' "$?"
a=123
[[ "$a" =~ ^[0-9]+$ ]]; check '[[ =~ ]]' '0' "$?"
a=2
[ $a -gt 1 ]; check '[ -gt ]' '0' "$?"
[[ $a -gt 1 ]]; check '[[ -gt ]]' '0' "$?"

echo "成功 $pass / 失敗 $fail"
[[ $fail -eq 0 ]]
