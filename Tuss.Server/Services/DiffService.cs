using System.Text;

namespace Tuss.Server.Services;

/// <summary>
/// Service för att räkna ut skillnader mellan två texter med LCS-algoritmen.
/// </summary>
public class DiffService
{
    /// <summary>
    /// Räknar ut diffen mellan gammal och ny text.
    /// Formatet är en enkel lista av instruktioner:
    ///   +Radinnehåll (Tillagd rad)
    ///   -Radinnehåll (Borttagen rad)
    ///    Radinnehåll (Oförändrad rad)
    /// </summary>
    public static string CreateDiff(string oldText, string newText)
    {
        var oldLines = SplitLines(oldText);
        var newLines = SplitLines(newText);

        var scoreMatrix = BuildLcsMatrix(oldLines, newLines);

        var result = new StringBuilder();
        WriteDiffLines(scoreMatrix, oldLines, newLines, oldLines.Length, newLines.Length, result);
        return result.ToString();
    }

    private static string[] SplitLines(string text)
        => text.Split(["\r\n", "\n"], StringSplitOptions.None);

    /// <summary>
    /// Bygger en poängmatris där scoreMatrix[oldIdx, newIdx] = längden på den
    /// längsta gemensamma delsekvensen (LCS) fram till den punkten.
    /// </summary>
    private static int[,] BuildLcsMatrix(string[] oldLines, string[] newLines)
    {
        var oldCount = oldLines.Length;
        var newCount = newLines.Length;

        var scoreMatrix = new int[oldCount + 1, newCount + 1];

        for (var oldIdx = 1; oldIdx <= oldCount; oldIdx++)
        {
            for (var newIdx = 1; newIdx <= newCount; newIdx++)
            {
                var linesMatch = oldLines[oldIdx - 1] == newLines[newIdx - 1];

                scoreMatrix[oldIdx, newIdx] = linesMatch
                    ? scoreMatrix[oldIdx - 1, newIdx - 1] + 1               // Förlänger LCS
                    : Math.Max(scoreMatrix[oldIdx - 1, newIdx],              // Hoppar över gammal rad
                               scoreMatrix[oldIdx, newIdx - 1]);             // Hoppar över ny rad
            }
        }

        return scoreMatrix;
    }

    /// <summary>
    /// Går baklänges i poängmatrisen och avgör om varje rad är
    /// tillagd (+), borttagen (-) eller oförändrad ( ).
    /// </summary>
    private static void WriteDiffLines(
        int[,] scoreMatrix,
        string[] oldLines,
        string[] newLines,
        int oldIdx,
        int newIdx,
        StringBuilder result)
    {
        var hasOldLines = oldIdx > 0;
        var hasNewLines = newIdx > 0;

        if (hasOldLines && hasNewLines && oldLines[oldIdx - 1] == newLines[newIdx - 1])
        {
            // Raderna matchar = oförändrad, fortsätt bakåt diagonalt
            WriteDiffLines(scoreMatrix, oldLines, newLines, oldIdx - 1, newIdx - 1, result);
            result.AppendLine(" " + oldLines[oldIdx - 1]);
        }
        else if (hasNewLines && (!hasOldLines || scoreMatrix[oldIdx, newIdx - 1] >= scoreMatrix[oldIdx - 1, newIdx]))
        {
            // Ny rad har högre (eller lika) poäng = den är tillagd
            WriteDiffLines(scoreMatrix, oldLines, newLines, oldIdx, newIdx - 1, result);
            result.AppendLine("+" + newLines[newIdx - 1]);
        }
        else if (hasOldLines && (!hasNewLines || scoreMatrix[oldIdx, newIdx - 1] < scoreMatrix[oldIdx - 1, newIdx]))
        {
            // Gammal rad har högre poäng = den är borttagen
            WriteDiffLines(scoreMatrix, oldLines, newLines, oldIdx - 1, newIdx, result);
            result.AppendLine("-" + oldLines[oldIdx - 1]);
        }
    }

    /// <summary>
    /// Applicerar en diff på en gammal text för att få fram den nya.
    /// </summary>
    public string ApplyDiff(string oldText, string diff)
    {
        var diffLines = diff.Split(["\r\n", "\n"], StringSplitOptions.RemoveEmptyEntries);

        var resultLines = diffLines
            .Where(line => line.StartsWith(' ') || line.StartsWith('+'))
            .Select(line => line[1..]);

        return string.Join(Environment.NewLine, resultLines);
    }
}